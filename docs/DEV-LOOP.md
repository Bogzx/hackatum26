# Dev loop for Oniro / OpenHarmony: devices, emulators, fast iteration (measured 2026-11-27)

Scope: the build-run-test loop any app or system feature for the Huawei challenge needs, driven headlessly by
agents and reproducible by the team and the jury. No product ideas here.

Labels: **[M]** measured or run on our Linux host on 2026-11-27 (Debian 13, 16 cores, 30 GB RAM, KVM, QEMU
10.0.13, `oniro-app` 0.23.0, OpenHarmony SDK 6.1 / API 23, command-line tools 5.1.0.840 with hvigor 5.18.5, Oniro
Emulator v7.0.4). **[AB]** `oniro-app` 0.23.0 README. **[D]** docs.oniroproject.org sources (repo
`eclipse-oniro4openharmony/eclipse-oniro4openharmony.github.io`, commit `01ede3a5`, 2026-11-16). **[R]** / **[F]**
the organisers' README / FAQ. **[L]** our earlier run on the same host (docs/CHALLENGE.md section 3). Anything not
labelled [M] or [L] was read, not run. Guesses are marked.

## 0. Short answers

1. Develop on Linux with `oniro-app` and the Oniro Emulator. Every step is one CLI call and was run today [M].
2. Edit to screenshot takes **5 to 6 s** on a hello-world app: build 2.8-4.3 s, install 0.3 s, launch 0.2 s, wait
   1.3 s, screenshot 0.3 s [M]. A type check without a build takes 1.2-1.6 s [M].
3. One emulator per worker: `oniro-app emulator start --instance N`, boot 8 s, 2.2 GB RAM (1.65 GB with
   `--memory 1536M`), about 1 % of one core when idle [M].
4. There is no Previewer, hot reload or emulator-free unit test run on Linux today: all three were tried and failed
   (section 3.3) [M].
5. The Oniro Emulator is a phone-class `default` device only. Tablet-sized screens work by resolution; wearable, TV,
   2-in-1 and foldable profiles exist only in the DevEco Emulator (Windows, Apple Silicon macOS) [R][M].
6. Two Oniro emulators do not see each other out of the box (separate NATs, same IP and MAC, no device UDID). With
   a custom launch (Wi-Fi mode, shared virtual LAN, unique serial numbers) app-level discovery through
   `distributedDeviceManager` found the peer once; pairing and data sync were not reached (section 5) [M]. Plan
   distributed demos on two real devices and treat the emulator route as an unfinished spike.
7. A retail HarmonyOS phone needs a HarmonyOS product, a HarmonyOS SDK of API 20+ and AppGallery Connect signing.
   The tools `oniro-app cmdtools install` downloads on Linux bundle HarmonyOS 5.1.0 / API 18, so that build fails
   until someone downloads newer tools with a Huawei ID (section 6) [M].

## 1. Device targets

| Target | Oniro Emulator (QEMU) | DevEco Emulator | Oniro on hardware | Retail HarmonyOS |
|---|---|---|---|---|
| Phone | Yes: `const.product.devicetype=default`, OpenHarmony 7.0.0.39, API 26, x86_64, 360x720 default [M] | Yes, HarmonyOS images, region file set to CN [R][F] | Volla Phone X23 and Plinius, OpenHarmony 7.0 branch [D] | Yes |
| Tablet | Resolution only: `--resolution 1280x800` boots and renders, density stays 1, type stays `default` [M] | Profile: Tablet [D] | none listed | Yes |
| Foldable | No | Profiles: Foldable, WideFold, TripleFold [D] | none | Yes |
| 2-in-1 | No (open request, device_board_oniro issue 11) | Profiles: 2in1, 2in1 Foldable [D] | none | Yes |
| Wearable | No. A `wearable`-only HAP fails to install (9568413); a 466x466 instance is a square phone UI [L] | Wearable, Wearable Kids; the only types offered outside region CN [F] | Oniro apps run on HarmonyOS watches [oniro-faq] | Yes, hdc over Wi-Fi [D] |
| TV | No | Profile: TV [D] | none | not checked |
| Car | No | Device type exists in the project wizard [R]; no emulator profile listed [D] | none | not checked |
| IoT board | n/a | n/a | HiHope HH-SCDAYU200 (`rk3568`) and Raspberry Pi 4B (`rpi4`), both on the OpenHarmony 6.1 branch [D] | n/a |

- API levels: 20 = OpenHarmony 6.0, 23 = OpenHarmony 6.1, 24 = HarmonyOS 6.1.1 only, 26 = OpenHarmony 7.0 [D][F].
  The Oniro Emulator (API 26) runs API 23 apps; the 5.1.0 tools cannot build API 26 [AB].
- Emulator inputs set from the host: 8 sensors, GNSS position, signal bars, incoming SMS and calls, all through
  `hdc shell param set emulator.*` [D]. Accelerometer [L] and GNSS parameter set/get [M] were run. The camera is a
  test pattern. No heart rate, no pedometer [L].
- The Oniro phones and boards have no downloadable image in the docs: each is a source build (150-180 GB disk,
  Docker) plus flashing [D]. They only matter if the organisers bring flashed devices.
- Which devices the organisers lend is not published ("many physical devices available: contact us" [R]).

## 2. Getting the emulators

### 2.1 Oniro Emulator on Linux (done; no account, no sudo if QEMU and KVM access exist)

```bash
# prerequisites: Node.js 20+, a JDK (java + keytool), qemu-system-x86_64 on PATH, user in the kvm group
export ONIRO_HOME=$HOME/oniro-tools && mkdir -p $ONIRO_HOME
npm install --prefix $ONIRO_HOME @oniroproject/oniro-app@0.23.0
export PATH=$ONIRO_HOME/node_modules/.bin:$PATH
oniro-app sdk install 6.1        # 2.5 GB download, 3.7 GB on disk, ~17 min here [L]
oniro-app cmdtools install       # 2.15 GB download, 6.5 GB on disk, ~4.5 min [L]
oniro-app emulator install       # 0.92 GB download, 7.6 GB on disk, ~1 min [L]
oniro-app doctor                 # must end with "No check failed."
```
Total 19 GB on disk [L]. Sources: `repo.huaweicloud.com` (anonymous) and GitHub releases.

Re-check before and during the event:
- `oniro-app --version` against `npm view @oniroproject/oniro-app version`: 0.22.0 and 0.23.0 both shipped on
  2026-11-26. Pin the version in the README.
- The emulator image: releases v7.0.1 to v7.0.4 came weekly, the last on 2026-11-23 (it fixes ArkTS timers that
  stopped under host load). After `emulator install --force`, pool instances need `--fresh`.
- `oniro-app doctor` on every machine that builds; `ls -l /dev/kvm`; free disk.

### 2.2 DevEco Studio Emulator on Windows (not run by us; a person does it)

1. Huawei ID, then download DevEco Studio (or the organisers' fallback installer [R]). Needs 16 GB RAM and 100 GB
   disk per its requirements page [D]; CPU virtualization on, Hyper-V conflicts are a known failure [F].
2. Launch once, close, set `<countryregion name="CN"/>` in
   `%AppData%\Huawei\DevEcoStudio<version>\options\country.region.xml` [F]. Without it only watch images show.
3. Tools > Device Manager > New Emulator > pick the type and the newest image; about 2 GB per image and about
   12 GB to run it; accept the HarmonyOS licence dialog [D].
4. These images are HarmonyOS. The docs say a `runtimeOS: "OpenHarmony"` project belongs on the Oniro Emulator or
   an OpenHarmony device [D], so plan a second, HarmonyOS product for this emulator (docs/CHALLENGE.md 3.4).
5. `devecocli` sensor, location and signing commands do not work outside mainland China [F]; inputs are GUI.

The Oniro Emulator also runs on Windows (Windows Hypervisor Platform, QEMU, Git Bash) and on macOS [D]; on
Windows the command-line tools ZIP must be downloaded by hand from the Huawei developer site [F].

### 2.3 Other images

| Image | How to get it | Account | State |
|---|---|---|---|
| Huawei HarmonyOS emulator for Linux | Ships in the HarmonyOS command-line tools 26.0.0; `oniro-app emulator harmonyos install 26`, `create`, `start`. Needs KVM and OpenGL 4.1. Phone image ~2 GB [AB] | Huawei ID for the tools download | Not run. [AB] reports an OpenHarmony-signed HAP installs and runs on it |
| RK3568 (DAYU200), Raspberry Pi 4 | Source build on the 6.1 branch, then flash; DAYU200 flashing needs udev rules (root) [D] | none | Not practical during the event |
| Volla X23 / Plinius | Source build (180 GB), unlocked bootloader, `fastboot` [D] | none | Only if a flashed phone is lent |
| Full SDK (system APIs) | `ohos-sdk-full` archive from the OpenHarmony daily builds, `oniro-app sdk install --from-archive` [AB][D] | none stated | Not downloaded |

Needs a Huawei ID: DevEco Studio download, DevEco automatic signing, any HarmonyOS command-line tools newer than
the 5.1.0 mirror copy, `oniro-app auth login` + `sign --harmonyos`. Needs none: everything in 2.1.

## 3. Fast iteration

### 3.1 Measured timings [M]

Project: `oniro-app create --sdk 23` EmptyAbility (one page, 3 on-device tests). Wall time of the whole command,
builds run under `systemd-run --user --scope -p MemoryMax=6G nice -n 15`. Bigger projects will be slower:
`CompileArkTS` alone is 1.9 s here.

| Step | Command | Time |
|---|---|---|
| Create, sign | `oniro-app create ...`, `oniro-app sign` | 0.1 s, 0.4 s |
| Cold build (no `oh_modules`, no `build/`) | `oniro-app build` | 6.8 s |
| Rebuild, nothing changed | `oniro-app build` | 1.1 s |
| Rebuild after a one-line ArkTS change | `oniro-app build` (it passes `--no-daemon`) | 4.3-4.4 s (3 runs) |
| Same, hvigor daemon | `hvigorw assembleHap --mode module -p product=default --daemon` | 2.8-2.9 s (3 runs); unchanged 0.45 s |
| Type check and ArkTS lint, no build | `oniro-app check arkts` / `--files <one file>` | 1.6 s / 1.2 s |
| codelinter | `oniro-app lint` | 2.9 s |
| Page and route inventory | `oniro-app screens` | 0.1 s |
| API lookup | `oniro-app api show <symbol> --api 23` | 0.13 s (1.4 s first call) |
| Emulator boot to `boot.completed` | `emulator start --instance N --wait-ready 300` | 8.2-8.3 s (fresh and restart) |
| Install / launch | `oniro-app app install` / `app launch` | 0.34 s / 0.19 s |
| Wait for an element | `oniro-app wait --target-id <id>` | 1.3 s |
| Screenshot / UI tree | `oniro-app screenshot` / `dump layout --flat` | 0.26 s / 0.9 s |
| Install with verification and smoke | `app apply --bundle <b> --smoke` | 5.1 s (2 s is a fixed delay) |
| UI flow, 2 steps | `oniro-app replay flow.json --launch` | 3.4 s |
| On-device tests, with both builds | `oniro-app test` | 12.2-14.7 s |
| On-device tests, HAPs already built | `oniro-app test --no-build` | 7.2 s |
| Sign a prebuilt HAP | `oniro-app sign --hap <unsigned.hap>` | 0.7 s |
| **Edit to screenshot** (build, install, launch, wait, screenshot) | loop below | **5.9 s** (3 runs) |
| Same with the hvigor daemon build | loop below, daemon variant | **4.7-5.0 s** (3 runs) |
| Two project copies building at once | `oniro-app build` x2 / daemon x2 | 4.2 s each / 2.9 s each |

### 3.2 The loop (copy-paste; each line was run today)

```bash
export ONIRO_DEVICE_SERIAL=127.0.0.1:$((55555 + N))      # this worker's instance, see section 4
B=<bundle name>
# 1. after every edit, before any build (1.2 s per file)
oniro-app check arkts --files entry/src/main/ets/pages/Index.ets
# 2. build + install + launch + see it (about 6 s)
oniro-app build --json > build.json || { cat build.json; exit 1; }   # diagnostics[] has file:line:col
oniro-app app install && oniro-app app launch
oniro-app wait --target-id <element id> --timeout 15000
oniro-app screenshot -o shot.jpeg && oniro-app dump layout --flat
# 3. before reporting done
oniro-app replay flows/golden1.json --launch --screenshots shots/     # exit 1 = flow diverged
oniro-app test --json > test.json                                     # exit 1 = a case failed, 2 = did not run
oniro-app app launch --smoke --smoke-screenshot smoke.jpeg && oniro-app logs crash --since 60 --json
```
Optional faster build (saves about 1.5 s per rebuild, costs about 0.4 GB RAM per project plus a shared 0.2 GB
Java process; one daemon per project root on 127.0.0.1:45000, 45001, ... [M]):
```bash
export OHOS_BASE_SDK_HOME=$HOME/setup-ohos-sdk/linux
$HOME/command-line-tools/bin/hvigorw assembleHap --mode module -p product=default --daemon
$HOME/command-line-tools/bin/hvigorw --stop-daemon        # when the worker is done
```
The plain hvigor call prints raw text, not the JSON diagnostics of `oniro-app build --json`.

A flow file is hand-written JSON (`version`, `bundle`, `steps[]` with `action`, `selector`, `expect`) [AB]; give
every interactive element an `.id()` so selectors survive text changes. `oniro-app serve mcp --project <dir>`
exposes 18 tools (build, check_arkts, test, apply, launch, dump_layout, input, screenshot, wait, logs_crash,
api_show, ...); `initialize` and `tools/list` answered here [M]. `--read-only` drops the device-changing ones.

### 3.3 Tried and not available on Linux [M]

| Wanted | What happened |
|---|---|
| DevEco-style Previewer | The Linux SDK ships `previewer/common/bin/Previewer`, but it does not start: 20 unresolved library references (`libshared_libz.so`, `libhilog.so`). No shim was tried. |
| Local unit tests without an emulator (`entry/src/test`) | `hvigorw test -p module=entry -p product=default` compiles the tests (`UnitTestArkTS` 2.1 s), prints `Linux` and hangs with no child process; stopped after 2 minutes. Put logic tests in `entry/src/ohosTest` and run them on the instance (7 s). |
| Hot reload | hvigor has `HotReloadBuild` / `assembleDevHqf` and the device has `bm quickfix`. `assembleDevHqf` built a signed `.hqf` in 1.4 s and `bm quickfix -a -f ... -d` printed `apply quickfix succeed`, but the patch held only `patch.json` (hvigor: `entry/build/config/buildConfig.json is not exists`), so the running page did not change. The change list comes from the IDE. Not solved. |

So the Linux substitute for the Previewer is: `check arkts` for errors (1.2 s), then the 5-6 s loop for pixels.

## 4. Many agents at once

```bash
N=<1..99, one number per worker>
free -g                                              # before every start
oniro-app emulator start --instance $N --wait-ready 180            # add --memory 1536M to save RAM
export ONIRO_DEVICE_SERIAL=127.0.0.1:$((55555 + N))
...
oniro-app emulator stop --instance $N                # never without --instance: that kills every QEMU [AB]
```
- Per instance [M]: RSS 2.16 GB at the default 2048M (PSS 2.15 GB), 1.65 GB at `--memory 1536M` (booted and ran
  the app; not stress-tested), 23 CPU ticks in 20 s idle with an app in front (1.1 % of a core), overlays 97 MB.
  Two instances raised host "used" memory from 8.9 GB to 12.9 GB.
- Ports, all on 127.0.0.1: hdc `55555+N`, VNC `5900+N`, serial `4444+N` [AB], seen in the QEMU command line [M].
  The default emulator (no `--instance`) started headless binds VNC and serial to all interfaces [L]: do not use
  it on shared Wi-Fi.
- Targeting: `ONIRO_DEVICE_SERIAL` works for every device command [M]. The README form
  `oniro-app --device <serial> hdc ...` fails with `unknown option '--device'` [M]; for raw hdc use
  `"$(oniro-app hdc --path)" -t <serial> ...`. With several devices connected and no serial, hdc fails and older
  paths may print success [F].
- Worktrees: each has its own `entry/build/`, `oh_modules/`, `.hvigor/`, so builds do not collide; two copies
  built at the same time with no slowdown [M]. `~/.hvigor` and `~/.ohpm` caches are shared.
- Size the fleet by RAM: per worker about 2.2 GB (emulator) + 0.4 GB (optional daemon) + the build itself
  (builds stayed under the 6 GB cap; the peak was not measured).

### Signing across worktrees [M]

`oniro-app sign` writes `signatures/` and rewrites `signingConfigs` in the tracked `build-profile.json5`. Paths are
relative, but the two password fields are encrypted with random material in `signatures/material/`, so they differ
in every checkout, and a tracked file turns dirty. The emulator rejects unsigned HAPs (9568320). The template has
no `.gitignore`, and `local.properties` holds an absolute SDK path.

| Option | Verified | Trade-off |
|---|---|---|
| A. One `signatures/` directory outside git, symlinked into every worktree; commit the `signingConfigs` block generated with it | Second copy built a valid signed HAP, `sign --bootstrap` said "already present", `build-profile.json5` unchanged | Worktrees stay clean. The committed block contains the encrypted form of the public SDK keystore password; a clean clone runs `oniro-app sign`, which replaces it |
| B. Commit `"signingConfigs": []`, run `oniro-app sign --bootstrap` per worktree | Generates material in 0.4 s | `build-profile.json5` is modified in every worktree; easy to commit by accident |
| C. Leave the project unsigned, sign the output: `oniro-app sign --hap <unsigned.hap> --out app.hap` | 0.7 s, installs | Nothing tracked changes, but `oniro-app test` and `app install` of the project need a signed project |

Recommendation: A for the fleet, C for the release artifact. Ignore `signatures/`, `*.p12`, `*.p7b`, `*.cer`,
`local.properties`, `oh_modules/`, `build/`, `.hvigor/`, `*.hqf` in git either way.

## 5. Multi-device and distributed features

Organisers: distributed feature testing is unsupported on both emulators [R]. What we saw [M]:

1. Stock pool instances: each guest has `eth0 10.0.2.15`, MAC `52:54:00:12:34:56`, on its own QEMU user network.
   `bm get -u` fails and `const.product.devUdid` is unset. `softbus_server`, `device_manager` and
   `distributeddata` are running. The guests cannot reach each other.
2. Hand-started QEMU with the pool's arguments plus (a) a first NIC on a host-local link between the two guests
   (`-netdev socket,listen=127.0.0.1:P` on one, `connect=127.0.0.1:P` on the other), (b) the user-network NIC
   second, for hdc, (c) `ohos.boot.sn=<unique>` on the kernel command line. Result: each guest got a different
   UDID; after `ifconfig eth0 192.168.77.x` ARP resolved both ways; the soft bus log on each side showed
   `DiscFound ... netIf=eth0, capa=64, ip=192.168.77.**` with the other guest's UDID.
3. `frankplus/DistroDemo` (API 23) built, installed and got `DISTRIBUTED_DATASYNC` on both. In the setup of
   step 2, tapping Pair logged `StartDiscovering ... capability = osdCapability` and stayed at "searching for
   devices" for over 10 s on both sides: the peer advertised capability 64 only. A `-netdev socket,mcast=` link
   on the loopback interface passed no traffic, and `ping` failed there even though ARP worked.
4. Wi-Fi variant: the image's own launcher, `run.sh --instance N --wifi --headless --audio none -s 2 -m 2048M
   -q <wrapper>`, with a QEMU wrapper that (a) rewrites the VNC and serial binds from `0.0.0.0` to `127.0.0.1`,
   (b) inserts `ohos.boot.sn=<unique>` before the last kernel argument (as the last token it was ignored),
   (c) replaces the Wi-Fi NIC backend `user,id=net1`: in the first QEMU by a hub (`hubport`) joining its NIC, a
   user network (`net=192.168.76.0/24`, DHCP, `hostfwd` for hdc to .15 and .16) and `socket,listen=127.0.0.1:P`;
   in the second by `socket,connect=127.0.0.1:P`. In each guest WLAN was switched on and the open network
   `VirtWifi` joined through Settings, scripted with `oniro-app input`; the join survives a reboot. Result: Wi-Fi
   addresses .15 and .16, ping between the guests 0 % loss. The soft bus still used the hdc-only `eth0`
   (10.0.3.15 in both guests) until `ifconfig eth0 down`, sent through hdc on the Wi-Fi address; after that its
   `local_device_info` showed the Wi-Fi address. Then Pair on the first guest logged
   `DistroDemo: found Oniro Emulator, pairing…` about 5 s after the tap, and the second guest logged
   `DiscRecv: broadcast`. Right after that, hdc commands over the Wi-Fi forwards hung on both guests (2 of 2
   runs), so the PIN dialog, the trust result, KV sync and file sharing were **not observed**.
5. Cost of that route: `run.sh --instance` copies a 4 GB `userdata.img` per instance, 2.2 GB RAM each, and the
   launch is hand-made (not `oniro-app emulator start`). Open: why hdc hangs once binding starts, and whether
   pairing completes. A watcher over VNC, or an hdc path the soft bus does not take over, is the next step.

Cheapest real setup, in order: (1) two loaned OpenHarmony or Oniro phones on one Wi-Fi network, the setup
DistroDemo was validated on (Volla Plinius and X23, API 23); (2) two loaned HarmonyOS devices, which adds the
HarmonyOS signing of section 6 and, per the OpenHarmony guide, the same account on both. A device plus an emulator
needs the emulator on the device's network, which the QEMU user network does not give; boards need a source build.

DistroDemo lessons for real devices: screens unlocked or the PIN dialog never shows; an ordinary bundle gets only
app-level trust, which the distributed file service ignores (the demo uses the whitelisted development bundle name
`com.example.myapplication`); label shared files `s1`; restart the app if the peer came online later; the soft bus
needs a device UDID.

## 6. Real devices

**(a) Retail HarmonyOS phone, from Linux** (not run: no account, no device).
1. Add a product with `runtimeOS: "HarmonyOS"`, `compileSdkVersion: "6.1.1(24)"`,
   `compatibleSdkVersion: "6.0.0(20)"` [F].
2. Get a HarmonyOS SDK of that release. The tools from `oniro-app cmdtools install` bundle HarmonyOS 5.1.0 /
   API 18: `oniro-app create --template HarmonyOSApp --sdk 24` warns, and the build fails with
   `00303168 SDK component missing` [M]. Download the HarmonyOS command-line tools 6.1.1 or newer from the Huawei
   developer site (Huawei ID) and install them beside the old ones:
   `ONIRO_CMD_TOOLS_PATH=$ONIRO_HOME/clt-hos oniro-app cmdtools install --from-zip <zip>` [AB].
3. `oniro-app auth login --manual` (EU accounts work; the developer agreement must be accepted once) [AB].
4. Connect the phone (USB: Developer Options, USB debugging; Wi-Fi: "Debugging via WLAN", then
   `oniro-app emulator connect --address <ip>:<port>`) [D][F].
5. `oniro-app sign --harmonyos` registers the connected device's UDID with the AppGallery Connect team and issues
   a debug profile valid about 14 days; then `oniro-app build`, `oniro-app app install` [AB][F].
An OpenHarmony-signed HAP is rejected by a retail HarmonyOS device [F]. The other route is the Windows laptop:
DevEco Studio, Project Structure > Signing Configs > automatic.

**Signing with AppGallery Connect files** (Mate 80, HarmonyOS 7.0.0, API 26 [M]). Our OpenHarmony-signed HAPs fail
with `9568393 verify code signature failed`. With a debug certificate and one debug profile per bundle from AGC
(the profile lists the phone's UDID, `hdc shell bm get --udid`), `scripts/sign-phone.sh` re-signs the output of
`scripts/build-haps.sh` with `hap-sign-tool sign-app` and installs it (`PHONE_SIGNING_DIR`, default
`~/phone-signing`: `key.p12`, `debug.cer`, `<bundle>.p7b`, `pw`; never in the repo). hap-sign-tool replaces an
existing signature, so no unsigned build is needed. A `type: debug` profile needs the device's UDID
(`9568423 device is unauthorized`), and the emulator reports none, so debug profiles can't be tried there.

**(b) Oniro / OpenHarmony device** (not run). `oniro-app app verify` describes our dev-signed HAP as "OpenHarmony
development material: OpenHarmony devices only" [M], and DistroDemo installs on two Volla phones after a plain
`oniro-app sign`. USB: choose "Transfer files" on the phone; then `oniro-app devices`, `app install --device` [D].

**System-signed HAP** (`oniro-app sign --apl system_basic|system_core --acls ...`): installs on the emulators;
"cannot be installed on a standard physical device" [F]. Whether a lent Oniro phone accepts it is a mentor
question. System APIs: the public SDK lacks their type declarations; a system-signed app can still reach them
with `requireNapi` from a `.ts` file (checked with one system module), so the Full SDK is optional (2.3).

**On site:** ask the Huawei mentors for a device slot early on Saturday; models and booking are not documented.

## 7. Reproducibility block for our README

Linux (every command run today except the installs, which ran earlier the same day):
```bash
# needs: Node.js 20+, JDK 17, qemu-system-x86_64, access to /dev/kvm, 20 GB disk
npm install -g @oniroproject/oniro-app@0.23.0
oniro-app sdk install 6.1 && oniro-app cmdtools install && oniro-app emulator install
git clone <repo> && cd <repo>
oniro-app sign                      # offline development signing, no account
oniro-app build                     # entry/build/default/outputs/default/entry-default-signed.hap
oniro-app emulator start --instance 1 --wait-ready 300
export ONIRO_DEVICE_SERIAL=127.0.0.1:55556
oniro-app app install && oniro-app app launch --smoke --smoke-screenshot smoke.jpeg
oniro-app test                      # on-device tests
oniro-app emulator stop --instance 1
```
Or install the released HAP: `oniro-app app install <file>.hap && oniro-app app launch --bundle <bundle>`.
Windows and macOS: the same commands; get the command-line tools ZIP by hand (`cmdtools install --from-zip`) and
enable Windows Hypervisor Platform [F][D].

DevEco Studio path (written from [R][F][D], not run by us; verify on the Windows laptop before publishing):
1. Install DevEco Studio, launch once, set the region file to CN, restart (2.2).
2. Device Manager: create a Phone emulator on the newest image and start it.
3. Open the repository, select the HarmonyOS product, Project Structure > Signing Configs > automatic signing.
4. Run. State in the README which product and emulator image the recording used.

## 8. Traps found today [M]

- `oniro-app create --sdk 23` writes `compatibleSdkVersion: 23`; the challenge minimum is 20. Edit it.
- `app launch --smoke` and `app apply --smoke` write their screenshot to the system temp directory unless
  `--smoke-screenshot` is given.
- `emulator status` once reported the default emulator as running while no QEMU existed; a shell command line
  containing the QEMU binary name was running at that moment (one observation; cause is a guess).
- The pool starts QEMU with other arguments than the image's own `run.sh` (`ohos.boot.hardware=x86_general`
  against `emulator`, no `--wifi`, no `--shared-dir`, one MAC for all instances). Features described for `run.sh`
  in the emulator guide are not all reachable through `emulator start --instance`.
- `run.sh --headless` binds VNC and the serial console to `0.0.0.0`; `ohos.boot.sn=` as the last kernel argument
  is ignored; without it the emulator has no UDID (`bm get -u` fails).
- hdc exits 0 on failures [L]; `oniro-app` device commands report them, raw hdc does not.
- Sensor and GNSS parameters reset at every boot [D]: golden-path scripts must set them each run.

## 9. Open questions for the mentors

1. Which devices can we borrow (model, HarmonyOS or Oniro, API level, how many, for how long)? Two for a
   distributed demo?
2. For lent HarmonyOS devices: do you register their UDIDs in our AppGallery Connect team, or sign for us?
3. Do the lent Oniro phones accept the SDK development signature, and a system-signed HAP?
4. Two emulators in `run.sh --wifi` mode on a shared network discovered each other here; is pairing between
   emulators expected to work, and is there a supported way to network two instances?
5. Is an OpenHarmony `default` product accepted on the DevEco Emulator, or is a HarmonyOS product required?
6. Is there a Previewer or hot reload for the Oniro toolchain on Linux that we missed?
