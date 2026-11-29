# Architecture

House Rules is an on-device protection layer for Oniro (OpenHarmony) between your apps and an AI agent. The layer
alone holds screen access. An agent sees each app only as a masked screen, where private text is replaced by
placeholders, and the layer types real values back only into fields where that kind of value belongs. Agent Assistant,
the demo client, is the task screen plus a cloud planner. Today the layer, the task loop and the demo client's screens
ship in one app (`org.blindfold.agent`), and a third-party agent plugs in as an HTTP planner through two routes
([AGENT-INTERFACE.md](AGENT-INTERFACE.md)). An agent running on the phone itself would need a system service, which
is not built.

This file covers the code layout, the ports and their adapters, one step of the loop, the wire format, the sink policy
and the platform APIs the phone side uses. It describes `main` as of 2026-11-28.

Related: the models, the prompt and what leaves the phone are in [AI-INTEGRATION.md](AI-INTEGRATION.md); the
platform facts we measured on the emulator are in [research/EMULATOR-FINDINGS.md](research/EMULATOR-FINDINGS.md);
known limits are in [KNOWN.md](KNOWN.md).

```
 Oniro emulator (one phone)                                             Laptop, 127.0.0.1
+-----------------------------------------------------------------+    +-----------------------------------+
| org.blindfold.agent                                             |    | gateway/  Node 24, port 8110      |
|                                                                 |    |                                   |
|  Demo client screens (EntryAbility, pages/Index)                |    |  POST /api/plan                   |
|     | AgentCommand (common event TO_EXT)                        |    |    checkPlanRequest               |
|     v                         ^ AgentEvent (common event TO_UI) |    |    Recorder: each body as received|
|  AgentAccessibility (AccessibilityExtensionAbility)             |    |    ReplyCache, CostLedger ($2 cap)|
|    AgentHost -> core runTask()                                  |    |    LlmClient -----------------------> DeepSeek
|   the layer:                                                    |    |    validateAction (core), 1 repair|
|      ScreenReader, ActionPerformer, AppCatalog (the tree)       |    |                                   |
|      ImageText, PiiDetector (MindSpore Lite), OwnerSecrets      |    |  GET /             panel          |
|      masker, Vault, validator, sink policy, restore             |    |  GET /api/sessions recordings     |
|      UserChannel (questions, refusals, log)                     |    |  GET /api/search   find a value   |
|      Planner (HttpPlanner) ------- masked PlanRequest --------------->|                                   |
|                                   <--- one JSON action --------------|                                   |
+-----------------------------------------------------------------+    +-----------------------------------+
| Other apps: fixtures (chat, bank, shop, check-in), stock apps   |
+-----------------------------------------------------------------+
| org.blindfold.helper (system_basic): turns the extension on     |
+-----------------------------------------------------------------+
```

On a Huawei Mate there is no accessibility extension for third-party apps. The same `runTask` then runs in the app's
test package (the UiTest runner, started with `aa test` by `scripts/phone-runner.sh`), with UiTest adapters for
reading, acting and opening apps.

## Layout

| Package | What it holds | Runtime |
|---|---|---|
| `core/` | Domain and use cases: wire format, ports, validator, masker and its rules, vault, field classifier, sink policy, restore, the `runTask` loop, fakes | Plain TypeScript in the subset ArkTS accepts. Tested on the host with vitest; compiled into the phone app as a HAR |
| `gateway/` | The cloud side: planner use case, prompt, LLM adapter, reply cache, cost ledger, recorder, HTTP server, panel | Node 24 |
| `device/` | The phone app `org.blindfold.agent`: accessibility extension, device adapters for core's ports, on-device vision, PII runtime and encrypted store, the demo client's UI, and the UiTest runner (`entry/src/ohosTest`) | ArkTS, hvigor |
| `device/helper/` | `org.blindfold.helper`, signed `system_basic`, enables the extension | ArkTS |
| `fixtures/chat`, `bank`, `shop`, `checkin` | Demo apps with synthetic data | ArkTS |
| `eval/`, `ml/` | Masking and live evaluation; training and baselines for a PII model | TypeScript, Python |

Dependencies point inward. `core/` imports no platform code. The gateway imports core's wire types and validator by
relative path (`../../core/src/wire`, `../../core/src/validate`). The phone gets core through
`scripts/sync-core.sh`, which copies `core/src` (without `fakes/`) as `.ets` files into
`device/blindfold_core/src/main/ets/core-gen/`. The ArkTS compiler then checks core under its own stricter rules, and
the entry module imports it as `blindfold_core`. The copy is generated and gitignored.

`core/test/architecture.test.ts` enforces the boundary on every CI run. Core must not import `@ohos`, `@kit`,
`node:` or `fs`, and must not call `fetch`, `require` or `process`. No fixture bundle name or demo text may appear in
product code. Every import is relative, and no ArkTS-banned construct is allowed (`any`, destructuring, object
spread, regex literals and the rest of the list in that test).

## Ports and adapters

Every external system is an interface. Each runtime picks its adapters in one place.

### Core ports (`core/src/ports.ts`)

| Port | Used for | Real adapter | Fake |
|---|---|---|---|
| `ScreenReader.observe()` | Read the foreground window as a `RawScreen` (unmasked) | `A11yScreenReader` in `device/entry/src/main/ets/agent/A11yScreenReader.ets` | `FakeScreenReader` in `core/src/fakes/screen.ts` |
| `ActionPerformer.perform(DeviceAction)` | Tap, long press, scroll, back, home, `set_text` with the literal value | `A11yActionPerformer` in `device/.../agent/A11yActionPerformer.ets` | `FakeScreenReader` (the same class: an action changes what the next observe returns) |
| `AppCatalog.list()`, `open(app)` | Installed launchable apps; start one | `LauncherAppCatalog` in `device/.../agent/LauncherAppCatalog.ets` | `FakeAppCatalog` in `core/src/fakes/others.ts` |
| `Planner.plan(PlanRequest)` | The cloud planner | `HttpPlanner` in `device/.../agent/HttpPlanner.ets` | `FakePlanner` (scripted turns) in `core/src/fakes/others.ts` |
| `UserChannel` | Questions, approvals, refusals, progress, cancel | `BusUserChannel` in `device/.../agent/BusUserChannel.ets` | `FakeUserChannel` in `core/src/fakes/others.ts` |
| `Clock` | `nowMs()`, `sleep(ms)` | `SystemClock` in `device/.../agent/SystemClock.ets` | `FakeClock` in `core/src/fakes/others.ts` |
| `PiiDetector.detect(candidates)` | Judge words the rules would let through; can only add masking | `MsLitePiiDetector` in `device/.../ml/MsLitePiiDetector.ets` (`unavailable` without a model file) | `FakePiiDetector` in `core/src/fakes/detectors.ts` |
| `ImageText.read(node)` | The text shown inside a large picture | `OcrImageText` in `device/.../vision/OcrImageText.ets` | `FakeImageText` (same fakes file) |
| `OwnerSecrets.load()` | The owner's saved details | `AssetOwnerSecrets` in `device/.../vault/AssetOwnerSecrets.ets` | `FakeOwnerSecrets` (same fakes file) |

`device/...` stands for `device/entry/src/main/ets`. The gateway's host e2e test has a second `Planner` adapter for
Node (`gateway/test/e2e/httpPlanner.ts`). It POSTs to a real gateway server on port 0, so the host tests cross the
real HTTP boundary. On-device tests in `device/entry/src/ohosTest/` run the device adapters against `FakeA11y.ts`, a
stand-in for the accessibility service that controls when each read completes.

### Gateway ports (`gateway/src/ports.ts`)

| Port | Used for | Real adapter | Fake |
|---|---|---|---|
| `LlmClient` | One chat completion, with its cost and the raw exchanges | `DeepSeekClient` in `gateway/src/adapters/deepseek.ts` | `FakeLlm` in `gateway/src/adapters/fakeLlm.ts` |
| `ReplyCache` | Content-addressed model replies | `FileReplyCache` in `gateway/src/adapters/replyCache.ts` | `MemoryReplyCache` (same file) |
| `CostLedger` | Reserve the worst-case cost before a call, settle the actual cost after, refuse past the cap | `FileCostLedger` in `gateway/src/adapters/costLedger.ts` | `MemoryCostLedger` (same file; the file ledger extends it) |
| `Recorder` | Append-only per-session records; list and read them | `JsonlRecorder` in `gateway/src/adapters/recorder.ts` | `MemoryRecorder` (same file) |
| `Clock` | `now()` | `SystemClock` in `gateway/src/adapters/clock.ts` | `FakeClock` (same file) |
| `PlanScript` | Scripted replies in the model's format (`PLANNER=script`, for runs without a key) | `FileScript` in `gateway/src/adapters/scriptPlanner.ts` | none: data, not a port (below) |

`PlanScript` is declared in `gateway/src/ports.ts`, but it wraps no external system, so it has no fake.
`composition.ts` reads the JSONL file, and `FileScript` then works on the parsed lines and the masked screens the
session has sent, with no file, network or clock access. It is itself the stand-in for the model, and the tests
run it directly on the golden scripts (`gateway/test/e2e/golden-<n>.jsonl`). A fake would be a second copy of it.

### Ports inside the phone app

| Port | Where | Real adapter | Fake |
|---|---|---|---|
| `AgentControl` (UI to agent) | `device/.../ui/control/AgentControl.ets` | `BusAgentControl` | `FakeAgentControl` (no test uses it yet) |
| `GatewayProbe` (is the gateway reachable) | same file | `HttpGatewayProbe` | `FakeGatewayProbe` in `FakeAgentControl.ets` (no test uses it yet) |
| `A11yConfig` (helper: enable the extension) | `device/helper/entry/src/main/ets/enable/enableAgent.ets` | `SystemA11yConfig` in `a11yConfig.ets` | `FakeConfig` in the helper's `ohosTest/.../EnableAgent.test.ets` |

### Composition

| Runtime | File | What it picks |
|---|---|---|
| Extension | `device/entry/src/main/ets/agent/composition.ets`, `compose()` | The device adapters above. One `ScreenCache` is shared by the reader (which writes it) and the performer (which reads it). One PII detector and one image reader per process. `AgentHost` wraps the planner in `HiddenTally`, which counts what the model and the picture reader hid. The gateway URL comes from the start command, default `http://10.0.2.2:8110` |
| UiTest runner (Mate) | `device/entry/src/ohosTest/ets/runner/UiTestDevice.ets` | The same `compose()` with a `UiTestScreenReader` (a layout dump on the emulator, per-type lookups on the Mate), `UiTestActionPerformer` and `UiTestAppCatalog`. The app list comes from the laptop (`scripts/runner-apps.mjs`) |
| Demo client UI | `device/entry/src/main/ets/entryability/EntryAbility.ets`, `onCreate` | `BusAgentControl`, `HttpGatewayProbe`. `AgentSession` also creates an `HttpGatewayProbe` as its default until `connect` replaces it, so this runtime picks that adapter in two places |
| Gateway | `gateway/src/composition.ts`, `compose(settings)` | `PLANNER=deepseek` with a key: `DeepSeekClient`. `PLANNER=fake` (the default): `FakeLlm`, which answers `fail` with "no model configured". `PLANNER=script`: `FileScript` from `SCRIPT_FILE`. Always `JsonlRecorder`, `FileCostLedger`, `FileReplyCache` under `DATA_DIR` |

Settings are read once in `gateway/src/settings.ts` (from the environment and the repo-root `.env`) and passed in.
Nothing reads config at import time.

## One step of the loop

`runTask(deps, options)` in `core/src/agent.ts` is the only use case on the phone. It knows the accessibility tree
and the action set, and nothing about any particular app. Before the first step it calls `apps.list()` once. If the
list fails, the task ends `failed` with cause `apps_unavailable`, before any planner call. With Blindfold on, it
then loads the owner's saved details and masks the task text with `maskTask`. Each unknown word of the task gets its own handle, and a word on a later
screen that matches it gets the same handle, so "Maria" in the task and "Maria Nowak" in the chat share one.

Each step (`TaskRun.step`, then `TaskRun.act`):

1. Observe with `screen.observe()`. `A11yScreenReader` walks the active window breadth-first (at most 400 nodes, 4 s
   timeout) and refuses its own bundle's window. It stores the live elements in `ScreenCache` under a new
   generation. A failed read (timeout, no window, or another error, as while an app is still starting) is
   retried every 500 ms, up to 4 reads in all. Then the task ends `failed` / `observe_failed`.
2. Read pictures: up to two `Image` nodes at least a fifth of the screen wide and tall go to `imageText.read`. Each
   line read becomes a `Text` node under the image. An unreadable image adds nothing.
3. Mask with `maskScreenWith` in `core/src/masker.ts` (Blindfold off: `unmaskedScreen`, which still blanks password
   fields). The owner's saved values are matched first. The rules in `core/src/rules/` find typed spans: email, URL,
   IBAN (mod-97 and country length), card (Luhn), amount, date, phone, codes, digit runs. Each span becomes a handle
   from `Vault.handleFor`, and the same value always gets the same handle. Runs of capitalised words in prose are
   masked as names, even when the words are common. Every other word passes only if it is on the bundled common-word
   lists (EN, DE, PL, UI and platform words, generated without first names and sensitive terms,
   `core/data/README.md`) or is the label of an installed app. Runs of other words become one `<TEXT_n>`. Words the
   PII detector judges personal are masked as well; control labels are not sent to it. The text of a password field
   becomes a handle as a whole. Ids, roles, bounds, flags and parent links pass unchanged.
4. Plan: the loop builds a `PlanRequest` and calls `planner.plan(request)`. `HttpPlanner` POSTs it to
   `/api/plan`. On the gateway, `plan()` in `gateway/src/planner/plan.ts` runs `checkPlanRequest` and records the
   body as received, then `planStep` builds the prompt (`gateway/src/prompt/v8.ts`) and calls the
   model (`callModel`: cache lookup, `ledger.reserve`, `llm.complete`, `ledger.settle`, record the exchange). It
   then validates the reply with core's `validateAction`. If the reply is invalid, the model gets one repair turn
   (`repairMessages`); a second invalid reply returns `invalid_plan`. Planner errors (`spend_cap`, `llm_timeout`,
   gateway unreachable, ...) end the task as `planner_error`.
5. Validate again on the phone: `validateAction(planned.action, scopeOf(request))` in `core/src/validate.ts`
   checks the action against the masked screen the planner was given: exact fields per type, the target is a node id
   on that screen, every handle in `type` text is in the request's handle list, `open_app` names a listed app,
   `wait` is 0-3000 ms. An invalid action is recorded with its code (`unknown_target`, `unknown_handle`, ...); three
   in a row end the task `failed` / `invalid_actions`.
6. Restore under the sink policy (only for `type`): `restoreType(action, raw, vault, user, destinations)` in
   `core/src/restore.ts` classifies the target field from the raw screen (`classifyField`), then walks the text:
   literal characters stay as typed, and each handle is looked up in the vault and judged by `verdictFor` (next
   section). On `ask` it calls `user.approve`; on `refuse` or a denial it calls `user.showRefusal` and the step is
   recorded `refused`. The result is a `SetTextAction` holding the literal text. This is the only place a real value
   joins an action.
7. Act with `performer.perform(DeviceAction)`, or `apps.open(app)` for `open_app`. `A11yActionPerformer` finds the
   target again in the live tree by its `componentId` and checks that the same app is in front and that no newer
   observation replaced the screen. Otherwise it returns `not_found` and touches nothing. `done`, `fail`, `wait` and
   `ask_user` never reach the performer.
8. Record: a `StepRecord {step, action, outcome, note}` goes into the history that the next `PlanRequest`
   carries. The note is the planner's own thought (up to 500 characters, written from masked input), a validation or
   refusal code with a message that names only handles and kinds, or the user's answer masked with `maskText`.
   `user.progress` gets the same record for the phone's step log, plus display fields that no `PlanRequest`
   carries: `appLabel`, `targetLabel`, `displayNote` (the note with real values) and, for a `type` step, typed or
   refused, `displayText` (the text the planner asked for, with real values).

A task ends with `done`, `failed` (`agent_gave_up`, `observe_failed`, `invalid_actions`, `apps_unavailable`),
`cancelled`, `step_limit` (30 steps) or `planner_error`. Each result type is a variant with a `kind`
(`core/src/result.ts`).

## The wire format

`core/src/wire.ts` is the only definition of what travels between the phone and the gateway (protocol 1). The
gateway imports the same file.

- `PlanRequest`: `protocol`, `sessionId`, `step`, `task`, `blindfold` (`on`/`off`), `screen` (`app` bundle name and
  `WireNode`s with `id`, `role`, `text`, `hint`, `bounds`, `flags`, `parent`; `bounds` is `[]` when the phone could
  not read the position), `apps` (bundle name and launcher label), `history` (`StepRecord`s), `handles`
  (`handle`, `type`, `originApp`, `source`, and the masked `label` of a saved detail).
- `Action`: `tap`, `long_press`, `type` (target plus text mixing literal words and handles), `scroll`, `back`,
  `home`, `open_app`, `wait`, `ask_user`, `done`, `fail`.
- `PlanResponse`: `{kind: 'action', action, thought, usage}` or `{kind: 'error', code, message}`, where `code` is
  one of `bad_request`, `llm_timeout`, `llm_failed`, `invalid_plan`, `spend_cap`.

With Blindfold on, `task`, `text` and `hint` are masked, and handles carry their type and origin app, never a value.
`runTask` builds each `PlanRequest` from the masked screen, and none of the following goes into one. The type
system does not stop it (a `RawNode` has the same shape as a `WireNode`); the canary tests listed at the end do.

| Never sent | Defined in | Where it stays |
|---|---|---|
| `RawScreen` / `RawNode`, the unmasked screen | `core/src/result.ts` | The phone: `runTask` passes it only to `restoreType`, the step log labels and the performer |
| `VaultEntry.value`, the real value behind a handle | `core/src/vault.ts` | Phone memory, one vault per task |
| `SetTextAction`, the action holding the literal text | `core/src/ports.ts` (`DeviceAction`) | Built by `restoreType`, consumed by the performer |
| `ApprovalRequest.value` | `core/src/ports.ts` | The approval dialog on the phone, over the in-bundle bus |
| `ProgressEvent.appLabel`, `targetLabel` | `core/src/ports.ts` | The phone's step log |
| Display copies with real values: `TaskDone.displaySummary`, `TaskFailed.displayReason`, `RefusalNotice.displayReason`, `ProgressEvent.displayNote`, `ProgressEvent.displayText` | `core/src/result.ts`, `core/src/ports.ts`; built by `displayText` in `core/src/restore.ts` | The phone's result card, step log and refusals. `summary`, `reason` and the history notes keep the handles |
| Password field text | | Masked as one `<TEXT_n>` handle (on) or blanked (off) |
| Screen captures and the owner's saved details | `device/.../vision`, `device/.../vault` | The phone: pictures are read there, details are stored in Asset Store |

The gateway accepts a body only if it is UTF-8, at most 256 KB, and has exactly the `PlanRequest` fields. It also
checks protocol 1, a session id matching `[A-Za-z0-9][A-Za-z0-9_-]{0,63}`, unique node ids, parents that exist and
handles shaped `<TYPE_n>` (`gateway/src/planner/request.ts`). Rejected bodies are recorded under `_rejected`.

The demo client's UI and the extension exchange a second set of messages, `core/src/control.ts`: `AgentCommand` (start, cancel,
answer, approve) and `AgentEvent` (progress, ask, approval, refusal, finished). These carry real values (the approval
shows the value it asks about) and never leave the bundle; see the bus below.

## Sink policy

The table is `sinkVerdict(type, field)` in `core/src/sink.ts`. Rows are the field kind from `classifyField`;
columns are the value type of the handle. `NAME` and `ADDRESS` are free text tagged by the field or label it was seen
in.

| Field kind | Takes without asking (`allow`) | Every other type |
|---|---|---|
| `iban` | IBAN | refuse |
| `name` | TEXT, NAME | refuse |
| `address` | TEXT, ADDRESS, NUM | refuse |
| `amount` | AMOUNT, NUM | refuse |
| `email` | EMAIL | refuse |
| `phone` | PHONE | refuse |
| `date` | DATE | refuse |
| `message`, `search`, `password`, `unknown` | nothing | ask |

A saved detail of the owner (`DETAIL`, for example a document number) follows `detailVerdict` instead: it goes in only
into a text-taking field whose hint or visible label is the detail's label, and is refused otherwise.

`sinkVerdict` returns `allow`, `ask` or `refuse`, and `verdictFor` in `core/src/restore.ts` turns that into what the
phone does:

- `allow` types the value. `refuse` shows no dialog: the step is recorded `refused` with code `wrong_field` and the
  phone shows the refusal.
- `ask` from the table (a message, search, password or unknown field) is refused too, except for a value the owner wrote
  into the task text, or a password-field value going into a password field.
- An IBAN read from a picture whose checksum fails is refused (`misread`).
- The only question for the owner is per app: a password-field value, an IBAN, a card number or a saved detail asks
  before it goes into an app the owner has not allowed it into yet (`first_app`, `secret_origin`). The phone shows the
  real value and the field's label and waits. A yes lets that value into that app for the rest of the task
  (`Destinations`). A denial, a cancel or no answer within 120 s (`BusUserChannel`) counts as `denied`, which is
  refused the same way, and binds nothing.
- No typed field takes CARD or URL, so a card number or a link goes in only through a field no kind vouches for, and
  only when the owner wrote it into the task.
- A handle the vault does not know is refused (`unknown_handle`), and so is a target that is not on the raw screen
  (`unknown_target`). Literal text from the planner is typed as written.
- The refusal note in the history names handles, value types and field kinds, never a value.

`classifyField` (`core/src/fieldkind.ts`) decides the field kind from what the field is before what it says it
holds. In order: the `password` flag; a `Search` role; a `textarea` or `richeditor` role as `message` (a search box
or message editor stays one whatever its placeholder says); keywords in the field's own hint (EN/DE/PL); the
nearest label above or to the left within 120 px (a button or other clickable node there does not count as a label);
else `unknown`.

In golden path 3 the injected message asks for the IBAN in the bank's search box and in the chat composer. Both are
`ask` fields, so the phone asks, and the step is refused when the owner says no
(`core/test/e2e.test.ts`, "golden path 3").

## Platform APIs on the phone

| Need | API | Code | Notes |
|---|---|---|---|
| Screen access to other apps | `AccessibilityExtensionAbility`, `type: "accessibility"`, capabilities `retrieve` and `gesture` | `device/.../agentext/AgentAccessibility.ets`, `device/entry/src/main/module.json5`, `resources/base/profile/accessibility_config.json` | `onConnect` creates the `AgentHost` that runs `runTask`. The app requests `ohos.permission.INTERNET` and `ohos.permission.CUSTOM_SCREEN_CAPTURE` and is signed APL `normal` |
| Read a window | `AccessibilityExtensionContext.getWindowRootElement()`, `AccessibilityElement.attributeValue(...)` for `bundleName`, `componentType`, `text`, `accessibilityText`, `hintText`, `isVisible`, the flags, `componentId`, the rect, and `children` | `A11yScreenReader.ets`, `A11yRead.ets` | The root read is retried up to 5 x 300 ms because a window that is still starting refuses the connection (`9300000`) |
| Tap, long press, scroll | `injectGestureSync(GesturePath)` at the node centre: 80 ms tap, 1200 ms long press, 400 ms swipe | `A11yRead.ets` `tapGesture`, `swipeGesture` | Some clickable components ignore `performAction('click')` (launcher icons, the Settings dark-mode tiles); the click is only the fallback for a node without bounds |
| Type | `performAction('focus')`, then `performAction('setText', {setText})` | `A11yActionPerformer.setText` | `setText` does nothing until the field has focus |
| Back, home | `performAction('back' / 'home')` on the window root | `A11yRead.ets` `globalAction` | |
| Soft keyboard | `inputMethod.getCurrentInputMethod()` and `getWindows()` to see whether the keyboard window is up, then Back to close it before touching | `A11yRead.ets` `hideKeyboard` | Otherwise the keyboard takes the next touch |
| List and open apps | The launcher's accessibility tree: cells keyed `SwiperPage_GridItem_[<bundle>___...]` (`inspectorKey`) with the label in a Text; open = go home, tap the cell, check that `bundleName` of the front window is that app | `LauncherAppCatalog.ets` | A normal app gets `202`/`201` from the bundle and ability APIs that list or start other apps (EMULATOR-FINDINGS 3.5) |
| Show a question or approval | The same launcher path: `LauncherAppCatalog.launch` brings the app's own screen to the front while it waits for the owner, then reopens the app that was in front, so the next observe reads that app | `device/.../agent/Foreground.ets` | The planner's `open_app` goes through `open`, which refuses the app's own bundle |
| UI to extension messages | `commonEventManager.publish` with `bundleName: org.blindfold.agent`, `createSubscriber` with `publisherBundleName: org.blindfold.agent`; events `org.blindfold.agent.event.TO_EXT` and `TO_UI` carrying `control.ts` JSON | `device/.../bus/Bus.ets`, `BusUserChannel.ets`, `ui/control/BusAgentControl.ets` | Both directions are limited to our own bundle |
| Call the gateway | `@kit.NetworkKit` `http.createHttp().request(POST)`, connect timeout 5 s, read timeout 60 s | `HttpPlanner.ets` | The emulator reaches the host's `127.0.0.1` at `10.0.2.2` |
| Turn the extension on | `requireNapi('accessibility.config')`: `enableAbility`, `disableAbility`, `on('enabledAccessibilityExtensionListChange')`; `accessibility.getAccessibilityExtensionListSync` | `device/helper/entry/src/main/ets/enable/` | System API: needs a `system_basic` app with `WRITE_ACCESSIBILITY_CONFIG` and `READ_ACCESSIBILITY_CONFIG` (`oniro-app sign --apl system_basic --acls ...`). The helper enables only `org.blindfold.agent`, and turns it off first when it is already on, because after a reinstall the system can keep it connected with no capabilities (`9300003`) |
| Read a picture | `@ohos.screenshot` capture, cropped to the node's visible part; MindSpore Lite for text detection and recognition | `device/.../vision/` | Needs `CUSTOM_SCREEN_CAPTURE`. The capture stays in memory on the phone |
| Keep the owner's details | Asset Store (`@kit.AssetStoreKit`), never synced | `device/.../vault/AssetOwnerSecrets.ets` | |
| Read and act on the Mate | UiTest `Driver` from the test package, apps started with `aa start` | `device/entry/src/ohosTest/ets/runner`, `.../uitest` | Limits in [KNOWN.md](KNOWN.md#on-a-huawei-phone) |
| Start a task without the UI | `aa start -b org.blindfold.agent -a EntryAbility --ps task "<task>" [--ps blindfold off] [--ps gateway <url>]` | `commandFromWant` in `WantCommand.ets` | Used by `scripts/e2e-emulator.sh`. Refused unless the system's caller uid is root (0) or the shell (2000), so other apps cannot start tasks or send debug commands |

The accessibility element APIs used here are deprecated since API 12; the build prints warnings, no errors. The
emulator forgets the enabled extension when it restarts, and reinstalling the app disables it, so
`scripts/install-demo.sh` runs the helper again. The accessibility notes above were measured on the Oniro emulator
(`OpenHarmony-7.0.0.39`, API 26). A retail Huawei phone refuses the extension; the Mate uses the UiTest runner.

## Where the claims are tested

| Claim | Test |
|---|---|
| Core is platform-free, app-agnostic, ArkTS-compatible | `core/test/architecture.test.ts` |
| Golden paths 1-4 through `runTask` with fakes; with Blindfold on, no real value in any serialized `PlanRequest` | `core/test/e2e.test.ts` |
| Golden paths 1-3 and 5-7 through the real gateway HTTP server, with leak checks on the bytes recorded on disk | `gateway/test/e2e/golden*.test.ts` |
| Golden paths 1 and 7 on the flat screens of the Mate's reader | `gateway/test/e2e/golden-flat.test.ts` |
| Owner details, picture text, PII detector verdicts | `core/test/owner.test.ts`, `image-text.test.ts`, `detector.test.ts` |
| Sink policy, password origin, bound destination, field classification on real fixture trees | `core/test/sink.test.ts` |
| Validator codes | `core/test/validate.test.ts` |
| Masker on real accessibility dumps, leak hunts | `core/test/masker.test.ts`, `core/test/masker-leaks.test.ts` |
| Golden paths on the emulator | `scripts/e2e-emulator.sh` |

`make ci` runs the core, gateway and eval suites and the checks of the emulator test driver; the emulator run needs an emulator and is not part of CI.
