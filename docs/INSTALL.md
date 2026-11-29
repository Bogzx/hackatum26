# Install and run House Rules

How to put House Rules and its demo client, Agent Assistant, on a phone and see it work, from a clean machine. Every
command and time on the emulator path below ran on 2026-11-29 between 08:16 and 08:40 EET, on a clone of `main` at
`7e1a210` and the earlier release HAPs `blindfold-017687f-e9` (built from `017687f`), on Debian 13 x86_64. The release now
holds `blindfold-71f98a5-e9` instead, built from `main` at `71f98a5` with the E9 model and the "+" photo button. That
zip was then installed on a fresh emulator and golden 9 passed scripted with 0 of the card's values in the recordings
(2026-11-29); the times below are from the `017687f` run. Where a step was not run, it says so.

| Device | Does it work? | What you need |
|---|---|---|
| [Oniro emulator](#1-oniro-emulator) | Yes, the full demo | Linux x86_64 with KVM, Node 24, `oniro-app` 0.23.0, about 15 GB of disk, 3 GB of free RAM. No Huawei account, no JDK, no API key |
| [OpenHarmony device in developer mode](#2-an-openharmony-device-in-developer-mode) | Should install as is; not tested on hardware | `hdc`, USB debugging, an image that trusts the OpenHarmony SDK's development certificate |
| [Retail HarmonyOS phone (Huawei Mate 80)](#3-retail-harmonyos-phones-huawei-mate-80) | Not as an app. It ran only through a test runner started from a laptop | A Huawei developer account, plus Huawei's approval for the permissions below, which we don't have |
| Android phone or iPhone | No. House Rules is an OpenHarmony app (ArkTS HAPs); it does not run on Android or iOS | |
| macOS or Windows laptop, for the emulator | Not tested. We ran the emulator only on Linux x86_64 with `/dev/kvm`. oniro-app 0.23.0 lists other accelerators (hvf on macOS, whpx on Windows, tcg) and an arm64 emulator build; we have not tried any of them, nor WSL2 or a VM with nested KVM | On a Mac or Windows laptop, use a Linux x86_64 machine for the emulator |

## 1. Oniro emulator

### What you need

| What | Version or size | Needed for |
|---|---|---|
| Linux x86_64 with `/dev/kvm` | Debian 13 here | the emulator (QEMU with `-enable-kvm`) |
| Node.js | 24 (we ran 24.20.0) | `oniro-app`, the gateway |
| `oniro-app` | 0.23.0, from npm | `hdc`, the emulator, install and screen tools |
| Command-line tools | 5.1.0, via `oniro-app cmdtools install`, 6.5 GB | `hdc` |
| Oniro Emulator | 7.0.4 (OpenHarmony 7.0, API 26), via `oniro-app emulator install`, 7.6 GB plus about 1 GB per instance | the phone |
| RAM | 3 GB per emulator instance | |
| A VNC viewer | for example Remmina | to see and touch the phone |
| `git`, `curl`, `unzip`, `sha256sum` | any | |
| JDK 17 | only to build the HAPs yourself | not needed with the release HAPs |
| A DeepSeek API key | optional | your own tasks with the live model. Without one you get the scripted runs below |

With the release HAPs you don't need the OpenHarmony SDK, hvigor or Java. We checked: this machine has no `java` on
`PATH`, and the install and both demo paths below ran. `oniro-app doctor` then reports `fail java`, which you can
ignore unless you build. To build from source instead, follow the README's
[Build and run](../README.md#build-and-run); it adds JDK 17 and `oniro-app sdk install 6.1`.

### 1.1 Toolchain

```bash
export ONIRO_HOME=$HOME/oniro-tools && mkdir -p $ONIRO_HOME
npm install --prefix $ONIRO_HOME @oniroproject/oniro-app@0.23.0      # 3 s
export PATH=$ONIRO_HOME/node_modules/.bin:$PATH
oniro-app cmdtools install            # hdc
oniro-app emulator install
oniro-app doctor                      # node, cmdtools, hdc and disk should say ok
```

The `npm install` took 3 s into an empty home directory. We did not re-run the two downloads on 2026-11-29; they were
already on this machine. The README measured the whole toolchain, SDK included, at about 7.5 minutes of tool time on
our connection.

### 1.2 Repository and apps

```bash
git clone https://github.com/Bogzx/hackatum26.git && cd hackatum26          # 10 s
curl -LO https://github.com/Bogzx/hackatum26/releases/download/v0.1.0-hackatum/blindfold-71f98a5-e9-haps.zip
curl -LO https://github.com/Bogzx/hackatum26/releases/download/v0.1.0-hackatum/blindfold-71f98a5-e9-haps.zip.sha256
sha256sum -c blindfold-71f98a5-e9-haps.zip.sha256 && unzip blindfold-71f98a5-e9-haps.zip
(cd blindfold-71f98a5-e9 && sha256sum -c SHA256SUMS)                        # 9 lines, each OK
mkdir -p dist && cp blindfold-71f98a5-e9/*.hap dist/
```

The zip holds seven HAPs: `agent.hap` (House Rules and its accessibility extension), `assistant.hap` (the Agent
Assistant icon), `helper.hap` (turns the extension on), and the demo apps `chat.hap`, `bank.hap`, `shop.hap` and
`checkin.hap`, all with synthetic data. `INSTALL.txt` and `SIGNING.txt` are in it too. `dist/` is gitignored, and
`scripts/demo.sh` uses the HAPs there instead of building.

The clone and the `curl` lines work only once the repository and the release are public. We fetched the zip from the
release while it was still a draft, with
`gh release download v0.1.0-hackatum -R Bogzx/hackatum26 -p 'blindfold-71f98a5-e9-haps.zip*'`, and have not run the
`curl` lines.

The release HAPs come from `71f98a5` and the gateway from `main`. The runs below used the earlier `017687f` HAPs with
the gateway from `main` at `7e1a210`; the `71f98a5` HAPs were checked with golden 9, scripted.

### 1.3 Emulator and install

```bash
oniro-app emulator start --instance 1 --memory 3072M --wait-ready 300   # 13 s; add --fresh for a factory reset
scripts/demo.sh --instance 1                                             # 19 s
```

Instance N listens for `hdc` on `127.0.0.1:55555+N` and for VNC on `127.0.0.1:5900+N`. We ran instance 8
(`127.0.0.1:55563`, VNC `5908`), started with `--fresh`; check with
`"$(oniro-app hdc --path)" -t 127.0.0.1:55563 shell "bm dump -a" | grep blindfold`, which listed none of our apps before
the install.

`demo.sh` reuses the running instance, installs the seven apps, turns on the accessibility extension, resets the
demo chat, starts the gateway with its panel on port 8110 and brings Agent Assistant to the front. It ends with:

```
install-demo: ready: org.blindfold.agent's accessibility extension is connected on 127.0.0.1:55563
Blindfold demo is up.
  Panel (what the cloud saw):  http://127.0.0.1:8110/
  Phone screen:                VNC viewer on 127.0.0.1:5908 (e.g. remmina vnc://127.0.0.1:5908)
  Planner:                     Scripted planner, no model. No DeepSeek key found, so the gateway replays
                               golden path 1 (gateway/test/e2e/golden-1.jsonl) whatever task is typed.
```

Without `demo.sh`, install only: `scripts/install-demo.sh --serial 127.0.0.1:55556 --dist dist` (22 s), then start a
gateway as in 1.4. Both need running again after every emulator restart, because the emulator forgets that the
extension was on.

### 1.4 Run the agent

Pick one. Start a task by typing it into Agent Assistant on the phone and tapping Start, or from the laptop:

```bash
HDC="$(oniro-app hdc --path)"
"$HDC" -t 127.0.0.1:55556 shell "aa start -b org.blindfold.agent -a EntryAbility --ps task '<task>' --ps gateway http://10.0.2.2:8110"
```

`10.0.2.2` is the laptop as the emulator sees it.

**A. No key, the payment (what `demo.sh` starts).** Task: `pay the landlord's invoice from the chat`. The agent opens
Demo Chat, reads the Landlord's invoice, opens Demo Bank and fills in the transfer. Before the IBAN goes into the bank
for the first time, House Rules asks you in a banner at the top of the phone: tap **Allow once** within about 5 s, or
pull down the notification shade and answer there. If nobody answers for 120 s, House Rules blocks the IBAN and the
agent finishes without it. That is what happened when we left it alone: `task_end result=done steps=9`, the IBAN field
empty, and no IBAN in the recordings.

**B. No key, the plumber into Contacts.** A second gateway with the plumber's scripted plan, next to `demo.sh`'s,
in another terminal:

```bash
cd gateway && PORT=8112 PLANNER=script SCRIPT_FILE=test/e2e/golden-7.jsonl npm start     # panel on :8112
```

Then, from the repository root:

```bash
scripts/demo.sh --reset --instance 1                                                       # 19 s
"$HDC" -t 127.0.0.1:55556 shell "aa start -b org.blindfold.agent -a EntryAbility --ps task 'save the plumber Anna recommended in the chat as a contact' --ps gateway http://10.0.2.2:8112"
```

The scripted plan reads Anna's message in Demo Chat and creates the contact in the stock Contacts app: 10 steps in
about 30 s, no question to answer, and Contacts shows `Marek Zielinski`, `+49 171 3920017`. The plan replays fixed
steps, so it needs the chat on its list of chats and no plumber in Contacts. `--reset` puts the chat back on its list.
When we skipped it after golden 1, the chat was still open on the Landlord's thread and the plan stopped at step 2 with
`planner_error`. Delete the plumber in Contacts before you run it again.

**C. With a DeepSeek key, the live model.** Put `DEEPSEEK_API_KEY=...` and `SPEND_CAP_USD=0.10` in a `.env` file at
the repository root (gitignored). `scripts/demo.sh` then uses DeepSeek `deepseek-flash`, and any task you type is
planned by the model. Our golden 7 run with the live model (through `e2e-emulator.sh`, see 1.6) took 12 model calls
and cost $0.0128. With House Rules off
the model provider gets raw text, so type only made-up data.

**D. No key, no script (`PLANNER=fake`).** Start the gateway with `PLANNER=fake` instead. It has no model, so a task
fails at its first step. It still shows the masking: the panel holds the first request, where the task already reads
`save the plumber <TEXT_1> recommended in the chat as a contact`.

### 1.5 Check that it works

- Open the panel at <http://127.0.0.1:8110/>. Each step shows the screen the cloud received, with private values
  replaced by tags such as `<TEXT_1>`, `<PHONE_1>` and `<IBAN_1>`.
- Press Ctrl+F in the panel and type a value you saw on the phone, for example `Zielinski`, `3920017` or
  `DE89 3704 0044 0532 0130 00`. There should be no match.
- `/api/search` runs the same check over every recorded request:

  ```bash
  curl -s -G http://127.0.0.1:8110/api/search --data-urlencode 'q=3920017'      # "total":0
  curl -s -G http://127.0.0.1:8110/api/search --data-urlencode 'q=PHONE_1'      # "total":18 in run B
  ```

  Our results: run B (gateway on 8110) had 0 hits for `Zielinski`, `Marek`, `3920017` and `171 3920017`, and 18 for
  `PHONE_1`. Run A had 0 for the IBAN with spaces, without spaces and for `0130 00`, and 9 for `IBAN_1`.
- The recordings are JSONL files under `gateway/data/sessions/` (or the `DATA_DIR` you set), so
  `grep -c Zielinski gateway/data/sessions/*.jsonl` should print 0.
- On the phone the real values are where they belong: Contacts shows the plumber's name and number, and the bank's
  review screen shows the IBAN.

### 1.6 One command that runs and checks a path

```bash
scripts/e2e-emulator.sh --serial 127.0.0.1:55556 --golden 7 --dist dist           # no key: scripted plan
ENV_FILE=.env SPEND_CAP_USD=0.02 scripts/e2e-emulator.sh --serial 127.0.0.1:55556 --golden 7 --dist dist --live
```

It starts its own gateway on a free port, runs the task, answers House Rules' banner when one comes, and prints its
checks (16 for golden 7), among them `recordings hold neither the name nor the number` and `Contacts shows the real name`. It exits 0
when every check passes. `--golden 1,2,3,4,5,6,7,9` runs every path the emulator has. Artifacts go to
`dist/e2e/<time>/`.

### 1.7 Measured times

| Step | Time | Result |
|---|---|---|
| `git clone` | 10 s | `7e1a210` |
| Release zip download (from the draft release, with `gh release download`) | 1.7 s | checksums OK |
| `npm install` of `oniro-app` into an empty home | 3 s | |
| Fresh emulator instance, `--fresh` | 13 s | ready, no apps of ours |
| `install-demo.sh` with the release HAPs | 22 s (21 s from an empty home, no JDK) | extension connected |
| `demo.sh` on the running instance, HAPs in `dist/` | 19 s | "Blindfold demo is up" |
| Golden 7, scripted, `e2e-emulator.sh` | 62 s, 10 steps | PASS, 0 private values recorded |
| Golden 7, live `deepseek-flash`, `e2e-emulator.sh` | 71 s, 12 steps, $0.0128 | PASS, 0 private values recorded |
| Golden 7, scripted, by hand (run B), gateway on 8110 | 25 s, 10 steps | contact saved, 0 hits for name and number |
| `demo.sh --reset`, then run B with its gateway on 8112 | 19 s, then 27 s, 10 steps | contact saved, 0 hits for name and number, 10 for `PHONE_1` |
| Run B after golden 1, without `--reset` | 3 s | `planner_error` at step 2: the chat was still on the Landlord's thread |
| Golden 1, scripted, `e2e-emulator.sh` (it taps Allow once) | 34 s, 9 steps | PASS: review screen with the real recipient, IBAN and amount, 0 private values recorded |
| Golden 1 by hand with nobody answering the banner (run A) | about 2.5 min | IBAN blocked after 120 s, 0 hits for the IBAN |
| `PLANNER=fake` (run D) | under 1 s | 1 step, `task_end result=failed`, task masked |

The gateway's `npm ci` took seconds with a warm npm cache; we didn't time a cold one.

### 1.8 Common failures

| What you see | Why | Fix |
|---|---|---|
| A task ends at once with `planner_error`; the panel stays empty | The app uses the last gateway it was given. After `e2e-emulator.sh`, that is a port that no longer exists | Pass `--ps gateway http://10.0.2.2:8110` in `aa start`. After `demo.sh` had reinstalled the apps, a task without it reached 8110 |
| The task stops before the IBAN and the phone looks idle | House Rules is waiting for your answer in the banner | Tap Allow once, or answer from the notification shade. After 120 s it blocks the value |
| `demo.sh` exits with code 6 | Something else holds port 8110 | Stop that process. The phone app expects the gateway on 8110 |
| `Instance N's port(s) are taken` | Another emulator, or an instance started from another home directory, uses those ports | Pick another `--instance`, or `oniro-app emulator stop --instance N` |
| The agent only sees the lock screen, or does nothing after an emulator restart | The emulator locks after 10 minutes without input and forgets the extension when it restarts | Run `scripts/demo.sh --reset` (or `install-demo.sh`) again |
| `oniro-app doctor` says `fail java` | No JDK | Fine with the release HAPs. Building needs JDK 17 |
| A scripted task ends with `planner_error` at step 2 or later; the gateway log says `selector ... matches no node on the screen` | The scripted plan replays fixed steps, and the phone isn't where it expects: the chat is still open on a thread, or the plumber is already in Contacts | `scripts/demo.sh --reset`, and delete the plumber in Contacts. The live model doesn't have this problem |

## 2. An OpenHarmony device in developer mode

Not tested: we had no OpenHarmony hardware, only the emulator and a retail HarmonyOS phone.

What you need: a device running an OpenHarmony 6.0 or later image (API 20 or later, since the HAPs declare
`compatibleSdkVersion` 20), USB debugging on, and `hdc` from the command-line tools (`hdc list targets` shows it).
Install as on the emulator, with the device's serial:

```bash
scripts/install-demo.sh --serial <serial from hdc list targets> --dist dist
```

and reach the laptop's gateway through a reverse port forward, because `10.0.2.2` exists only inside the emulator:
`hdc -t <serial> rport tcp:8110 tcp:8110`, then start tasks with `--ps gateway http://127.0.0.1:8110`.

How the HAPs are signed (from `SIGNING.txt` in the zip): all seven with the OpenHarmony SDK's public development
material, a release-type profile for any device (no device list), certificate chain valid until 2049. Six apps are
APL `normal`. The helper is APL `system_basic` with `hos_system_app`, because enabling an accessibility extension takes
`WRITE_ACCESSIBILITY_CONFIG`. The profile's own validity ended in 2023; OpenHarmony doesn't enforce that window, and
the emulator installed the HAPs on 2026-11-29.

**Can you install them as is?** On a public OpenHarmony image, yes, we expect so, with no re-signing. On a vendor's
own build, probably not. The sources, read on 2026-11-29 (READ means the page was fetched and says so; INFERRED is our
reading of it):

- Public OpenHarmony builds trust apps signed under the OpenHarmony Application Root CA, which is the chain in
  `SIGNING.txt`. READ:
  [trusted_apps_sources.json (OpenHarmony)](https://raw.githubusercontent.com/openharmony/security_appverify/master/interfaces/innerkits/appverify/config/OpenHarmony/trusted_apps_sources.json),
  [BUILD.gn](https://raw.githubusercontent.com/openharmony/security_appverify/master/interfaces/innerkits/appverify/config/BUILD.gn).
- The device list (UDIDs) is checked for debug profiles, not for release profiles like ours. Developer mode is required
  to install a debug profile, not a release one. READ:
  [provision_verify.cpp, lines 327-393](https://raw.githubusercontent.com/openharmony/security_appverify/master/interfaces/innerkits/appverify/src/provision/provision_verify.cpp),
  [bundle_install_checker.cpp, CheckDeveloperMode](https://raw.githubusercontent.com/openharmony/bundlemanager_bundle_framework/master/services/bundlemgr/src/bundle_install_checker.cpp).
- The profile's validity dates are stored but not enforced; the certificate chain is checked against the signing
  time. READ (same `provision_verify.cpp`), and the emulator agrees.
- The helper's `system_basic` APL comes from its profile, and we saw no check that refuses it. INFERRED: we read
  only `bundle_install_checker.cpp`. OpenHarmony's docs say privileges edited into a profile apply to apps in debug
  mode, while a commercial device takes them from its app market. READ:
  [app-provision-structure.md](https://raw.githubusercontent.com/openharmony/docs/master/en/application-dev/security/app-provision-structure.md),
  [subsys-app-privilege-config-guide.md](https://raw.githubusercontent.com/openharmony/docs/master/en/device-dev/subsystems/subsys-app-privilege-config-guide.md).
- Builds that are not public OpenHarmony use a trust list with only Huawei's sources and preloaded apps. READ:
  [trusted_apps_sources.json](https://raw.githubusercontent.com/openharmony/security_appverify/master/interfaces/innerkits/appverify/config/trusted_apps_sources.json).
  That a given vendor device uses this list is INFERRED; it fits what the Mate did.

If your device refuses the HAPs, re-sign them with your own key using `hap-sign-tool` from the SDK
(`toolchains/lib/hap-sign-tool.jar`, needs a JDK). Sign a profile from the SDK's `UnsgnedReleasedProfileTemplate.json`
with your bundle name and APL (`sign-profile`), then each HAP (`sign-app`), as in OpenHarmony's
[hapsigntool guide](https://raw.githubusercontent.com/openharmony/docs/master/en/application-dev/security/hapsigntool-guidelines.md)
(READ). Simpler: build from source (README, Build and run), which signs with the SDK's material on your machine. If the
helper can't be installed, the extension can't be turned on: the agent app installs but has no screen access.

## 3. Retail HarmonyOS phones (Huawei Mate 80)

In short: we don't have access. On a retail HarmonyOS phone a third-party app can't run an accessibility extension,
which is how House Rules reads and operates other apps. It would take Huawei approving that permission for us, or a
partnership as a system app.

### What doesn't work, and why

We tried this on a Huawei Mate 80 (HarmonyOS 7.0.0.107, API 26) on 2026-11-28 (details in
[KNOWN.md](KNOWN.md#on-a-huawei-phone), [RUNS.md](RUNS.md#huawei-mate-80), and [DEV-LOOP.md](DEV-LOOP.md) for the
install errors):

- The release HAPs don't install. The Mate refused HAPs signed with the OpenHarmony SDK certificate:
  `code:9568393 error: verify code signature failed`. They have to be signed again with a debug certificate and
  profile from AppGallery Connect (AGC), and a debug profile has to name the phone's UDID (without it:
  `9568423 device is unauthorized`).
- The accessibility permission is refused. We signed the agent through AGC with a debug profile. With
  `ohos.permission.ACCESSIBILITY_EXTENSION_ABILITY` requested, `hdc install` fails with
  `9568289 install failed due to grant request permissions failed`. Asking AGC to add it to the profile's ACL list fails
  with `check aclPermissionList failed, exist permission not in support scope`. The same happens for the helper's
  `READ_ACCESSIBILITY_CONFIG` and `WRITE_ACCESSIBILITY_CONFIG`.
- The phone's Settings have no page to turn on a third-party accessibility service, and
  Huawei's API reference says the capabilities our extension calls are "no longer available in the system". The
  Huawei mentors confirmed on 2026-11-28 that nothing can be done about it at the event.
- The Agent Assistant icon opens nothing. Huawei's EcologicalRule blocks the jump from one app to another
  (sceneCode 12200) for debug-signed third-party apps and shows an AppGallery page instead. The agent's screen still
  opens from the recent apps list or from the laptop with
  `hdc shell aa start -U blindfold://agent -A ohos.want.action.viewData`.

### What ran instead

The UiTest runner. House Rules and the agent loop run inside the app's test package (`aa test`), started and held by a
laptop over USB with `scripts/phone-runner.sh`. Masking still happens on the phone. With the live model, golden paths
7 (124 s), 3 (90 s) and 1 (75 s) passed on 2026-11-28 at `91a2191`; golden 7's recordings held 0 private values.
`scripts/phone-demo.sh deploy` does the whole setup (see [DEMO.md](DEMO.md)).

To repeat it you need a Huawei developer account and an `oniro-app auth login` session on the laptop the phone is
plugged into, so `oniro-app sign --harmonyos` can register the phone's UDID and get a debug certificate and profiles
from AGC. You also need to build from source: the runner is the agent's test HAP, which is not in the release zip, and
the release's signatures are replaced anyway.

The limits of this route: a laptop has to start and hold the runner, typing takes 9 to 22 s per field, screens come
flat (no containers, no clickable rows), photo text was never read on the Mate, and the helper can't be installed at
all.

### What Huawei would have to approve

In plain words: we'd need Huawei to grant our app `ohos.permission.ACCESSIBILITY_EXTENSION_ABILITY`. Today only system
apps get that permission, so in practice it would take Huawei or a phone maker shipping House Rules as part of the
system. We looked at each route a third party has. Sources were read on 2026-11-29; READ means the page was fetched
and says so, INFERRED is our reading, MEASURED is what we ran on the Mate.

| Route | What it gives | Does it unlock House Rules? |
|---|---|---|
| Restricted permission (ACL) through AppGallery Connect | System_basic permissions on Huawei's list of about 100, requested in the profile, with a reason and a video per permission. Huawei reviews each within three working days | No. None of the three accessibility permissions is on the list (READ: [restricted permissions](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/restricted-permissions), [declare permissions in the ACL](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/declare-permissions-in-acl)), and AGC refused them: "exist permission not in support scope" (MEASURED) |
| `system_basic` APL for our app | All system_basic permissions | Not open to us. Normal apps reach system_basic permissions only through the restricted list (READ: [permission overview](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/app-permission-mgmt-overview)). OpenHarmony lists all three accessibility permissions as "available to system_basic or system_core applications, but not to normal applications" (READ: [permissions for system apps](https://raw.githubusercontent.com/openharmony/docs/master/en/application-dev/security/AccessToken/permissions-for-system-apps.md)) |
| Enterprise or MDM signing | Enterprise registration in AGC, an MDM certificate and profile with reviewed permissions, deployment to company devices | No. Neither the enterprise list nor the MDM list has an accessibility permission (READ: [enterprise apps](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/permissions-for-enterprise-apps), [MDM apps](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/permissions-for-mdm-apps)). That this closes the route is INFERRED from the lists |
| A system app, preloaded by Huawei or a phone maker | The permission and the system APIs | Yes, this is what it would take. We found no public partner program for it (searched, not found) |

The API itself points the same way. Huawei's reference marks the calls our extension makes (`getWindowRootElement`,
`performAction`, `injectGestureSync` and the rest) "deprecated since API version 12. Related capabilities are no longer
available in the system." Their replacements from API 20 are system APIs that need
`ACCESSIBILITY_EXTENSION_ABILITY`, and other callers get error 202 (READ:
[AccessibilityExtensionAbility](https://developer.huawei.com/consumer/en/doc/harmonyos-references/js-apis-application-accessibilityextensionability),
[the -sys reference](https://raw.githubusercontent.com/openharmony/docs/master/en/application-dev/reference/apis-accessibility-kit/js-apis-application-accessibilityExtensionAbility-sys.md)).
Huawei's Accessibility Kit opens only status queries and sending events to third parties (READ:
[Accessibility Kit](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/accessibilitykit-overview)).

What Huawei does offer agents is integration app by app: an app describes its features as InsightIntents that the
system assistant can call (READ: [InsightIntent](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/insight-intent-overview)),
and Agent Framework Kit starts an agent on Huawei's Celia platform, on phones and tablets in the Chinese mainland
only (READ: [Agent Framework Kit](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/hmaf-introduction)).
Neither lets an agent read or operate another app's screen (INFERRED), so House Rules could cover only the apps that
take part.

We did not test whether an app released through AppGallery escapes the EcologicalRule block on the Agent Assistant
icon.
