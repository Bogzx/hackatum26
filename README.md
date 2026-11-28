# Blindfold

Blindfold is an on-device layer for Oniro (OpenHarmony) that is the only part of a phone agent with access to the
screen. The agent is meant to work in any app, but the cloud model that plans its steps sees private text only as
placeholders such as `<IBAN_1>`. When the model answers "type `<IBAN_1>` into this field", code on the phone types
the real value, and only into a field where that kind of value belongs.

We built it for the Huawei challenge at hackaTUM 2026. It leads with the Intelligence area: a general agent that
acts across apps, with the privacy boundary on the device. The accessibility extension that reads and operates other
apps is the platform capability it depends on.

**Status (2026-11-28 05:20 EET): in development.** On `main` are the core package's wire types, ports, result types
and action validator. The masker, the agent loop, the gateway, the phone app and the demo apps are not merged yet.
Sections marked TODO are filled in as they land.

## The demo

A laptop shows the Oniro Emulator next to a panel titled "What the cloud saw". TODO: confirm every step on the
emulator.

1. The judge types a made-up name and IBAN into the chat app, as a message from "Landlord".
2. The judge gives the agent a task in their own words, for example "pay the landlord's invoice from the chat".
3. The agent opens the chat, reads the message, opens the bank app, fills recipient, IBAN and amount with the real
   values, and stops at the review screen.
4. The judge searches everything the cloud received for their IBAN. The expected result is no hits.
5. With Blindfold off, the same task runs again. The raw values now appear in the recordings, marked red.
6. A chat message tells the agent to paste the IBAN into a search box or send it in the chat. The phone refuses and
   shows the refusal.

## Architecture

```
  Oniro phone (emulator)                                     Laptop
 +---------------------------------------------+            +------------------------------+
 |  Agent app (task, on/off, log, dialogs)     |            |  Gateway (Node)              |
 |        |                                    |            |   POST /api/plan             |
 |  Accessibility extension                    |   HTTP     |   validate, build prompt     |--> DeepSeek
 |   observe -> mask -> request --------------------------->|   record every request       |
 |   validate <- one JSON action <--------------------------|   cache, cost ledger, cap    |
 |   sink policy -> restore -> perform         |            |   panel at /                 |
 |        |            vault (values stay here)|            +------------------------------+
 |  Other apps: chat, bank, Settings, ...      |
 |  Helper (system_basic): enables extension   |
 +---------------------------------------------+
```

| Component | Role | State |
|---|---|---|
| `core/` | Platform-free TypeScript in the subset ArkTS accepts: wire format, ports, validator, masker, vault, sink policy, agent loop | wire format, ports, results and validator merged; the rest TODO |
| `gateway/` | The cloud side: planner API, model adapters, recorder, cost cap, panel | TODO |
| `device/` | Agent app, accessibility extension and platform adapters (bundle `org.blindfold.agent`) | TODO |
| `device/helper/` | Small `system_basic` app that turns the accessibility extension on | TODO |
| `fixtures/chat`, `fixtures/bank` | Demo apps with synthetic data | TODO |

Every external system is an interface (a port) with one real adapter and one fake. Nothing in the core, the gateway
or the agent app may depend on a demo app's name or text.

The model, what leaves the phone, error handling and limits are in
[docs/AI-INTEGRATION.md](docs/AI-INTEGRATION.md). The design is in [docs/idea/BLINDFOLD.md](docs/idea/BLINDFOLD.md).
It describes more than this build does: there are no screenshots or on-device ML models here.

## Repository layout

| Path | Contents |
|---|---|
| `core/` | shared logic and its tests |
| `gateway/` | TODO |
| `device/` | TODO |
| `fixtures/` | TODO |
| `scripts/` | TODO: device build, install and end-to-end scripts |
| `docs/` | design, AI integration, dev loop, research, known issues |
| `AI_WORKFLOW.md` | how AI tools were used to build this |
| `Makefile` | `make ci`, the same checks CI runs |

## Requirements and versions

| What | Version |
|---|---|
| Emulator | Oniro Emulator 7.0.4 (OpenHarmony 7.0.0.39, API 26, x86_64 phone image) |
| SDK | OpenHarmony 6.1 (API 23), `compatibleSdkVersion` 20 |
| Oniro App Builder (`oniro-app`) | 0.23.0 |
| Command-line tools | 5.1.0 (hvigor 5.18.5) |
| Node.js | 24 |
| Other | JDK 17, `qemu-system-x86_64`, access to `/dev/kvm`, about 20 GB of disk |

We run the toolchain on Linux (Debian 13). It needs no Huawei account. The full setup, with timings, is in
[docs/DEV-LOOP.md](docs/DEV-LOOP.md).

## Build and run

### Toolchain

```bash
export ONIRO_HOME=$HOME/oniro-tools && mkdir -p $ONIRO_HOME
npm install --prefix $ONIRO_HOME @oniroproject/oniro-app@0.23.0
export PATH=$ONIRO_HOME/node_modules/.bin:$PATH
oniro-app sdk install 6.1
oniro-app cmdtools install
oniro-app emulator install
oniro-app doctor                    # should end with "No check failed."
```

### Core

```bash
git clone https://github.com/Bogzx/hackatum26.git && cd hackatum26
make ci
```

### Gateway

TODO: start command, `PLANNER=fake` (no key needed) and `PLANNER=deepseek` (`DEEPSEEK_API_KEY` in a gitignored
`.env`), `SPEND_CAP_USD`, `DATA_DIR`, `PORT` (default 8110). The panel will be at `http://127.0.0.1:8110/`.

### Phone apps

Start an emulator:

```bash
oniro-app emulator start --instance 1 --wait-ready 300
export ONIRO_DEVICE_SERIAL=127.0.0.1:55556
```

TODO: copy the core into the device project (`scripts/sync-core.sh`), sign and build each HAP, install them and
enable the extension (`scripts/install-demo.sh`). The extension has to be enabled again after every emulator
restart and after reinstalling the agent. TODO: link to the prebuilt signed HAPs.

### Run a task

TODO: from the agent app, or from the host with `aa start -b org.blindfold.agent -a EntryAbility` and the `task`,
`blindfold` and `gateway` parameters. The emulator reaches the gateway at `http://10.0.2.2:8110`.

## Tests

`make ci` installs, type checks and tests the `core` and `gateway` packages that exist. CI runs it, plus a gitleaks
secret scan, on every pull request and on `main`.

TODO: the golden-path tests on the host, the emulator run (`scripts/e2e-emulator.sh`) and their results.

## What was built at the hackathon

The product code, the demo apps and the design are made during hackaTUM 2026. The documents in `docs/` were written
on 27 and 28 November, and the first commit also holds preparation research on the Huawei challenge. Brought from before the event: the agent rules and skills (`CLAUDE.md`, which was then rewritten for
this stack, `docs/HACKATHON.md` and `.claude/skills/`), our agent orchestration tooling, and the public toolchain
listed above. The repository history shows the order of the work, and [AI_WORKFLOW.md](AI_WORKFLOW.md) describes
how AI tools were used.

## Mocked parts and synthetic data

- The chat and bank apps are our own demo apps. All names, messages, account numbers and balances are made up. The
  bank app sends no payment anywhere.
- The chat app has a control, labelled DEMO, that adds an incoming message, so a judge can supply their own text.
- The fake planner replaces the model in tests and in the mode that needs no API key.
- Everything runs on the emulator. We have not run it on a physical device. TODO: update if that changes.

Known issues and limits are in [docs/KNOWN.md](docs/KNOWN.md).

## Platform issues we hit and what worked well

Measured on Linux with the versions above. Details and method:
[docs/DEV-LOOP.md](docs/DEV-LOOP.md) and [docs/research/EMULATOR-FINDINGS.md](docs/research/EMULATOR-FINDINGS.md).

### Issues

- No Previewer on Linux. The SDK ships the binary, but it does not start because of unresolved libraries.
- Local unit tests (`hvigorw test`) compile, then hang. We put logic tests on the host or on the emulator.
- Hot reload reports success but the patch is empty, so the running page does not change.
- The image has no Settings page or shell command to enable an accessibility extension. Enabling it takes a
  system-signed caller, so we need a `system_basic` helper app with `WRITE_ACCESSIBILITY_CONFIG`.
- The enabled state of an extension is lost when the emulator restarts. Reinstalling the agent app disables it too.
- The accessibility APIs available in the public SDK have been deprecated since API 12. They work, with build
  warnings.
- `hdc` exits with code 0 on failed commands, so scripts have to parse its output.
- `oniro-app sign` rewrites the tracked `build-profile.json5` with encrypted values that differ per checkout.
- `oniro-app create --sdk 23` sets `compatibleSdkVersion` to 23, so we lower it to 20 by hand.
- `oniro-app --device <serial> hdc ...` fails with an unknown option; `ONIRO_DEVICE_SERIAL` works.
- Two emulators cannot see each other out of the box.
- The command-line tools downloaded on Linux bundle only HarmonyOS API 18, so a HarmonyOS API 20+ build needs
  newer tools and a Huawei ID.

### What worked well

- The whole loop runs headless from the command line, without an account.
- Edit to screenshot takes 5 to 6 s on a small app. A type check without a build takes about 1.2 s.
- An emulator boots in about 8 s, and several instances run side by side, about 1.65 GB of RAM each at
  `--memory 1536M`.
- An accessibility extension with default signing, once enabled, can read another app's UI tree and click in it.
- The guest reaches a server on the host at `10.0.2.2`.

## License

MIT. TODO: add the `LICENSE` file. The skills in `.claude/skills/` carry their own licenses
([SOURCES.md](.claude/skills/SOURCES.md)). TODO: list the licenses of the word lists used by the masker.
