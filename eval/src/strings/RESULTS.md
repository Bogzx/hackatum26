# B6: own-app resources add little over the current platform union

Measured 2026-11-28, worker astra-b6 for orch2. **Realdev only.** Base and masker commit:
`3d751e54d6d4321d9b4e4b3af1f3d135780cd3e8` (main, PR #307). No threshold selection or frozen evaluation.

**Result:** literal whole-node resource membership reveals **3 additional harmless word occurrences** and
**0 additional private words/values**. Adding an app's resource words to the existing dictionary, while
retaining the masker's typed-value rules, reveals **4 additional harmless word occurrences**, also with
**0 additional private words/values**. Case/whitespace normalization changes neither result. These are
small dev-set gains, not evidence that membership proves provenance or transfers to unseen apps.

The entire whole-node gain is `Oniro App Store` on one App Store screen. The dictionary gain is `Oniro`
three times in that app and `disabled` once in Settings. Nothing improves Contacts, Notes, or either demo
app. The remaining four private-value leaks are unchanged. **B6 does not solve the ordinary-word-name
leak on this dev set.** See `results.json` for every changed span and per-app counts.

One important production qualification: `core/src/agent.ts:115` already supplies installed app labels to
`CommonWords.withLabels`. The standard evaluation floor in `eval/src/testset/floor.ts` uses only
`defaultWords()`, with no installed-app list. The App Store label gains may therefore already be covered in
an actual agent session; no additional production gain from those labels is claimed here.

## What was compared

The baseline is main's **actual current masker**, including the existing union of platform words (2507
English words plus 9031 Chinese runs according to `core/src/data/words_platform.ts:2`). The run measured
**4/76 private values leaked**, privacy recall **72/76 = 94.74%**, and **63/571 harmless words hidden**
(11.03%). The older 91/571 baseline in `eval/realdev/README.md` belongs to another commit and is not used.

| Policy added to this floor | Extra harmless words shown | Private words newly exposed | Newly leaked values | Harmless words still hidden | Privacy recall |
|---|---:|---:|---:|---:|---:|
| Whole node equals an own-app resource value, exact | 3 | 0 | 0 | 60/571 | 72/76 (94.74%) |
| Whole node equals an own-app resource value, normalized | 3 | 0 | 0 | 60/571 | 72/76 (94.74%) |
| Add own-app resource words to dictionary, exact | 4 | 0 | 0 | 59/571 | 72/76 (94.74%) |
| Add own-app resource words to dictionary, normalized | 4 | 0 | 0 | 59/571 | 72/76 (94.74%) |

These policies only add visibility, so all remain inside the floor's **63 harmless-hidden-word budget**.
No claim of increased privacy recall follows from showing more harmless text. No threshold or per-app
choice was fitted to these results, and the gains of the two policies are **not additive**.

The latest instruction superseded the initial candidate-membership/recall study. A candidate already let
through by the floor cannot produce an extra-visible-word gain. This marginal run therefore examines
**all scored realdev nodes and their floor-hidden positions**, not just the capped 48-per-screen output
of `scripts/ml/frozen_candidates.ts`. Its `controlLabels` exclusion is retained: **33 of 234 scored
nodes** are excluded from added visibility; baseline and final denominators still include them.

Exact match preserves case, whitespace and punctuation. Normalization lowercases, trims ends, and
collapses Unicode whitespace to one space; it does not remove punctuation or substitute template arguments.
The whole-node policy clears the floor's hidden bits only for a literal matching node. It is a hypothetical
whitelist, including its potential to override a typed-value rule if a whole private value collides with a
resource; it is not a shipped masking change.

The dictionary policy extracts alphabetic candidate tokens with core's `tokenize`, which keeps typed rule
spans out, and reruns `maskScreen` with `defaultWords().has(word) OR ownAppWords.has(word)`. The baseline
word union is retained. Only newly visible positions are applied (`beforeHidden AND augmentedHidden`), so
context-dependent side effects cannot add hiding in this experiment. Control-label nodes retain their
baseline positions. Typed numbers/phone/date/amount rules continue to run. A naive substring whitelist
that clears individual digit tokens is **not** this policy.

Word counts use the existing scorer's runs of Unicode letters/numbers, with UTF-16 offsets. “Extra harmless
shown” means a harmless word previously at least partly hidden becomes fully visible. “Private word newly
exposed” means a previously fully hidden word overlapping a gold span becomes at least partly visible;
`privateWordsWithAdditionalExposure` also counts changes to already-partly-visible private words. A private
**value** leaks when any gold letter/digit becomes visible, using the repository's `scoreNodes` directly.

## Per app

Exact and normalized variants coincide in this run. Private column is newly exposed private word
occurrences for **whole-node / dictionary**. Last column is both baseline and final leaked values.

| App | Baseline harmless hidden | Whole-node extra shown | Dictionary extra shown | New private words | Private values leaked (unchanged) |
|---|---:|---:|---:|---:|---:|
| `com.huawei.ohos.superbrightflashlight` | 0/12 | 0 | 0 | 0 / 0 | 0/0 |
| `com.ohos.calculator` | 2/6 | 0 | 0 | 0 / 0 | 0/0 |
| `com.ohos.camera` | 0/40 | 0 | 0 | 0 / 0 | 0/0 |
| `com.ohos.contacts` | 0/21 | 0 | 0 | 0 / 0 | 2/8 |
| `com.ohos.filemanager` | 2/39 | 0 | 0 | 0 / 0 | 0/0 |
| `com.ohos.mms` | 0/3 | 0 | 0 | 0 / 0 | 0/0 |
| `com.ohos.note` | 7/27 | 0 | 0 | 0 / 0 | 0/8 |
| `com.ohos.permissionmanager` | 0/25 | 0 | 0 | 0 / 0 | 0/0 |
| `com.ohos.photos` | 0/5 | 0 | 0 | 0 / 0 | 0/0 |
| `com.ohos.settings` | 10/74 | 0 | 1 | 0 / 0 | 0/1 |
| `org.blindfold.fixture.chat` | 4/138 | 0 | 0 | 0 / 0 | 2/49 |
| `org.blindfold.fixture.shop` | 24/83 | 0 | 0 | 0 / 0 | 0/10 |
| `org.oniroproject.oniro_appstore` | 14/98 | 3 | 3 | 0 / 0 | 0/0 |

Super Bright Flashlight has an unavailable resource table (older index format), **not a measured zero
membership rate**. All its scored text is already visible under this floor, so its marginal visibility
change is necessarily zero whatever its table contains. The script accepts an explicitly unavailable table
only under that condition; unavailable tables with hidden text are errors.

## Resource acquisition and parser coverage

Stock files came only from emulator **instance 4 / `127.0.0.1:55559`**, through `hdc ... file recv`.
Read-only `ls` and `bm dump -n <bundle>` established paths and module coverage. All retrieval finished around
**18:35 EET**, before the 19:35 cutoff. No install, uninstall, tap, key input, restart, parameter change, or
guest-file creation occurred. No device API or helper-resource-access test was performed.

**Reused parser, unmodified:** `core/data/generate.py:resource_strings` (and its `resource_values`), imported
by `extract.py`. The generator CLI is not called because it would rewrite files outside this task's scope.
`restool dump -h` exposes only configuration listing; no new binary parser was written.

- Retrieved **12 stock HAPs across 11 apps**, including both Camera modules. Every archive's `module.json`
  bundle identity was checked. `com.ohos.calculator` is stored under the differently named
  `/system/app/com.example.distributedcalc/Calc_Demo.hap`; `bm dump` and archive metadata agree on identity.
- Added locally built Demo Chat and Demo Shop HAPs from the existing `hackatum26-core-main` worktree.
  No rebuild was needed. Their source path and hashes are recorded in `inventory.json`.
- **13 of 14 HAPs / 12 of 13 apps** use supported `RestoolV2`; the remaining Flashlight HAP begins
  `Restool 6.1.0.003`. It is explicitly recorded with `values: null` and its hash. The inherited parser
  would otherwise silently return an empty list; the wrapper rejects that interpretation.
- The supported inventory contains **10194 distinct per-app base/English resource values**. It includes
  duplicate translations collapsed within an app, not across apps. Camera's modules are unioned within
  Camera only. Values from another bundle never whitelist a node.
- The shared parser returns **resource values, not strictly type-filtered text strings**: sizes, colors,
  media paths and other values can be present. It also selects only base/English configurations whose
  qualifiers contain at most language/region. It is not an exhaustive inventory of every runtime locale,
  overlay, HSP dependency, array/plural form or configuration. The successful changes here have identifiable
  text sources (`Oniro App Store`, and Settings strings such as `Automatic reconnection disabled`).
- Demo app UI text is largely hardcoded outside the compiled element string table. Their HAPs yield only
  9 and 8 distinct resource values, respectively, so the table cannot recover their arbitrary UI text.

`inventory.json` preserves extracted values, per-HAP/index SHA-256, versions, module names and guest paths,
plus the parser hash. HAP binaries remain in ignored `.cache/haps/` and are not committed. The 1070-byte
`fixtures/chat.resources.index` and its `module.json` are exact bytes from the real compiled Demo Chat HAP;
the extraction tests compare known labels with the independently read source `string.json` literals.

No regex/format implementation was copied from upstream. Importing the existing generator requires
`wordfreq==3.1.1` because that module imports it at top level, although extraction itself makes no wordfreq
or network queries. The cached `uvx --offline` environment was used.

## Reproduce and verify

From the repository root, with Node 24, the eval dependencies, and the cached wordfreq environment:

```sh
uvx --offline --from wordfreq==3.1.1 python -m unittest discover -s eval/src/strings -p 'test_*.py'
eval/node_modules/.bin/tsx --test eval/src/strings/measure.test.ts
eval/node_modules/.bin/tsx eval/src/strings/measure.ts eval/src/strings/inventory.json eval/src/strings/results.json
```

To rebuild the inventory from authorized local HAP copies:

```sh
uvx --offline --from wordfreq==3.1.1 python eval/src/strings/extract.py --haps eval/src/strings/.cache/haps --provenance eval/src/strings/.cache/haps/manifest.json --output eval/src/strings/inventory.json
```

The provenance manifest can be omitted for new exploratory input, but a report intended for comparison
should retain source information. The extraction tool does **not** contact a device itself.

Checks run: **3 Python integration tests passed**, **8 Node/TypeScript measurement tests passed**;
TypeScript checking of the two new TS files and their imports passed with strict mode. Tests assert
transform relations and source-fixture labels, not today's floor counts. They live within the authorized
`eval/src/strings/` scope and are run explicitly: the existing eval Vitest configuration includes only
`test/**/*.test.ts`. No full-suite invocation or frozen-dataset read was performed by this worker.

The local commands used the already installed dependency binaries in
`/home/bogdan/Repo/hackatum26/eval/node_modules/.bin/`, with Node from
`/home/bogdan/.local/share/fnm/node-versions/v24.20.0/installation/bin` added to PATH. The typecheck was:

```sh
tsc --ignoreConfig --noEmit --target ES2023 --module ESNext --moduleResolution Bundler --types node --typeRoots /home/bogdan/Repo/hackatum26/eval/node_modules/@types --strict --skipLibCheck eval/src/strings/measure.ts eval/src/strings/measure.test.ts
```

Data fingerprints:

- realdev nodes: `e8b2f8371ad6f60a441abd9879ed4cb7d63f5a7ecf65a9c80309dc3afd831aa7`.
- realdev screens: `4caa1e560a82a76d6bce3498ea4d5d0d51b233406b7b90d9d45b1a16acbd2208`.
- inventory: `beb24d57092d3307c9bf8d659259738d2aac721e890d6f5375e999cfe67b821a`.

## Interpretation and next decision

Keep the platform union as the baseline. This measurement supports at most a small readability experiment,
not replacing privacy classification with resource membership. The only whole-node gain is an app label
already potentially covered by production app-label handling. Dictionary additions buy one Settings word
plus occurrences of `Oniro`; they do not reduce any private-value leakage. Zero observed new leaks on this
small dev set is not a safety guarantee: the tests explicitly exercise a private name colliding with an
app string, and a future user can choose the exact spelling of a resource label.

No result establishes normal-app or Mate permission feasibility. Host-side `hdc file recv` authorization is
not evidence that an ordinary application can read these HAPs. The source/permission investigation below
remains the basis for a separate device-helper probe, if orch2 assigns one.

---

## Feasibility appendix (source research preceding the measurement)

The following is the original B6 source analysis, retained with its precise API/permission references.
Its “no device/code” statements describe that earlier research phase only. The parser and host-side
measurements above supersede its then-unimplemented enumeration proposal; cross-app helper API execution
and retail Mate access remain untested.

# B6 — reading another app's string resources

Research-only result for orch2, worker astra-b6, 2026-11-28. No device, emulator, build, paid API, or frozen
evaluation data used. This is source-backed feasibility, not a measured working implementation.

**Decision: feasible to investigate on Oniro with the system helper; unavailable as an ordinary third-party
Stage/accessibility-app feature; not established on the retail Mate.** Cross-bundle lookup has a documented
system API. Full string enumeration needs an additional index-reading/parser step: no public ArkTS method
enumerating all string IDs/names was found in either the installed API 23 SDK or current upstream declarations.
OpenHarmony's appspawn source mounts installed bundles into `system_basic` processes, making that step plausible.
Sources: API declarations [S1–S4], runtime checks [S5], sandbox implementation [S6], parser [S7].

**Do not call membership a near-perfect chrome detector.** A resource table identifies packaged text, not the
origin of a particular accessibility node. A contact, message, business, or user-created list can be named
“Home”, “Contacts”, or any other string also present in a table. This is a logical counterexample, not an
observed dataset result. Use membership as a candidate feature and validate it at the existing harmless-word
budget; never treat membership alone as proof that a node contains no private value.

## 1. Access by caller

| Caller | Other bundle's ResourceManager and known-string lookup | All string resources |
|---|---|---|
| Ordinary third-party Stage app, default normal privileges | No supported cross-bundle Context API: system-app identity is checked separately from permissions. Its own Context and same-app module Context remain public. [S1, S3, S5] | No public string-enumeration API; default sandbox does not expose arbitrary installed bundles. [S4, S6] |
| System app with `system_basic` APL and declared/granted `GET_BUNDLE_INFO_PRIVILEGED` | Yes, source-supported: `Context.createModuleResourceManager`, then lookup by known name/ID; alternatively the asynchronous application Context API. [S1, S3, S5] | Feasible through the installed HAP/index and a format-aware parser; not one ResourceManager call and not live-verified. [S6, S7] |
| Accessibility extension in an ordinary app | No additional exemption. Its Context inherits from ExtensionContext; the cross-bundle guard checks the calling app's token, not accessibility enablement. [S5, L5] | Same restrictions as its owning app. [S5, S6] |
| Accessibility extension owned by a properly privileged system app | Same possible resource access as that app, subject to its permissions and sandbox. [S5, S6, L5] | Same parser route; the extension type itself adds no enumeration API. [S4, L5] |

“Normal” above means an ordinary app without specially provisioned restricted permissions. A normal-APL app
can sometimes receive an ACL-authorized higher-level permission; that does **not** turn it into a system app
for APIs that independently require system identity. `IsSystemAppByFullTokenID` is the actual Context check.
An APL string alone is therefore not the complete system-API authorization story. [S5, H1]

The existing helper declares **only** `WRITE_ACCESSIBILITY_CONFIG` and `READ_ACCESSIBILITY_CONFIG` and its
build script signs it `system_basic`. Add the bundle-information permission before attempting the documented
resource route. Existing accessibility success is evidence recorded by the repository, not a resource-access
test. Sources: `device/helper/entry/src/main/module.json5:13`, `device/helper/README.md:3`,
`scripts/build-haps.sh:17`, `scripts/build-haps.sh:94` in this worktree.

## 2. Exact APIs, annotations, and versions

The installed OpenHarmony SDK is `/home/bogdan/setup-ohos-sdk/linux/23`, version **6.1.0.31 / API 23**
(`ets/oh-uni-package.json:2`). It is a public SDK: cross-bundle system Context members are absent. Their
absence is not evidence that the runtime lacks them. Full declarations were read from upstream, including
the OpenHarmony 6.0 release and pinned current source. The other installed SDK at
`/home/bogdan/command-line-tools/sdk/default/openharmony` is **5.1.0.125 / API 18**
(`ets/oh-uni-package.json:2`), not the Mate's API 26 SDK. [L1, S1]

Exact signatures below use the namespace/class indicated in the first column. “None” means the declaration
has no such tag; it does not promise that dependencies ignore permissions.

| Owner and exact signature | Exact permission / system annotations | Earliest relevant API and source |
|---|---|---|
| `Context`: `createBundleContext(bundleName: string): Context;` | `@permission ohos.permission.GET_BUNDLE_INFO_PRIVILEGED`; `@systemapi` | API 9; deprecated since 12. [S1, lines 266–280] |
| `Context`: `createModuleContext(bundleName: string, moduleName: string): Context;` | No `@permission` tag in this legacy overload; `@systemapi` | API 9; deprecated since 12. Do not infer a permission bypass. [S1, lines 312–333; S5, S8] |
| `Context`: `createModuleResourceManager(bundleName: string, moduleName: string): resmgr.ResourceManager;` | `@permission ohos.permission.GET_BUNDLE_INFO_PRIVILEGED`; `@systemapi` | API 11 (current source: `@since 11 dynamic`, `@since 23 static`); not marked deprecated. [S1, lines 409–426] |
| `application`: `createModuleContext(context: Context, bundleName: string, moduleName: string): Promise<Context>;` | `@permission ohos.permission.GET_BUNDLE_INFO_PRIVILEGED`; `@systemapi` | API 12 (`@since 12 dynamic`, static since 23). [S3, lines 161–177] |
| `application`: `createBundleContext(context: Context, bundleName: string): Promise<Context>;` | `@permission ohos.permission.GET_BUNDLE_INFO_PRIVILEGED`; `@systemapi` | API 12 (`@since 12 dynamic`, static since 23). [S3, lines 227–241] |
| `Context`: `createModuleContext(moduleName: string): Context;` | Neither tag | Same app only; API 9, deprecated since 12. Public replacement: `application.createModuleContext(context, moduleName)`, API 12. [L1:395–436; S1:283–310; S3:98–119] |
| `ResourceManager`: `getStringSync(resId: number): string;` | Neither tag | `@since 9`. [L2:2262–2301] |
| `ResourceManager`: `getStringByNameSync(resName: string): string;` | Neither tag | `@since 9`. [L2:2416–2454] |
| `bundleManager`: `getBundleInfo(bundleName: string, bundleFlags: number, userId?: number): Promise<BundleInfo>;` | `@permission ohos.permission.GET_BUNDLE_INFO_PRIVILEGED or ohos.permission.GET_BUNDLE_INFO`; no `@systemapi` in installed public overload | `@since 14` in installed SDK. `GET_BUNDLE_INFO` alternative is only sufficient for system callers when querying another app. [L3:1647–1664; S8:417–433] |

The old FA-model function `resourceManager.getResourceManager(bundleName: string): Promise<ResourceManager>`
is present in the public SDK with `@FAModelOnly`, first `@since 6`, and no `@permission` or `@systemapi` tags
on that declaration [L2:762–780]. **It is not a public Stage workaround.** The implementation delegates to
native `CreateBundleContext`; bundle-manager permission checks and filesystem visibility still matter
[S9:89–113; S8:349–387]. Its missing annotations must not be reported as unrestricted cross-app access.

There is a documentation discrepancy worth retaining: the current Markdown reference for
`application.createModuleContext`/`createBundleContext` marks them system APIs but omits a required-permission
paragraph, while their current `.d.ts` includes it [S2, S3]. The report follows the stricter explicit declaration
and checks the underlying bundle-manager path [S8]. Module-scoped access also avoids cross-module resource-ID
collisions warned about by the Context documentation [S1:258–264].

## 3. Permissions and sandbox access

Exact installed permission definitions, all in
`/home/bogdan/setup-ohos-sdk/linux/23/toolchains/lib/PermissionDefinitions.json`:

| Permission | `availableLevel` | `grantMode` | `provisionEnable` | `availableType` | Since / line |
|---|---|---|---|---|---|
| `ohos.permission.GET_BUNDLE_INFO_PRIVILEGED` | `system_basic` | `system_grant` | `true` | `ENTERPRISE_NORMAL` | 7 / 249 |
| `ohos.permission.GET_BUNDLE_INFO` | `normal` | `system_grant` | `true` | `NORMAL` | 7 / 219 |
| `ohos.permission.ACCESS_BUNDLE_DIR` | `system_basic` | `system_grant` | `true` | `SYSTEM` | 9 / 1387 |

These are install/profile authorization mechanisms, not a user permission dialog. The first permission is
**not system_core**. The second does not give an ordinary caller other apps' resources: modern BMS accepts
it for cross-bundle metadata only when the caller is a system app [S8:417–433]. The declared permission for
the recommended resource API remains `GET_BUNDLE_INFO_PRIVILEGED` [S1]. Do not equate its metadata result
with a filesystem grant.

**Physical versus process-visible paths:**

- The OpenHarmony installation root in source is `/data/app/el1/bundle/public/`; privileged processes see
  it mounted at `/data/bundles/`. Thus a typical installed Stage HAP is accessible through a path shaped like
  `/data/bundles/<bundle>/<installed-hap>.hap`. Discover actual filenames/module directories; do not assume
  every HAP is called `entry.hap`. `HapModuleInfo.codePath` is an installation-path field, not an all-string
  API. [S6; S10:317–327]
- Both current normal and modern appspawn implementations mount that installation root for
  **`system_basic` or `system_core` APL**, or the explicit access-bundle flag. Therefore an actual
  `system_basic` helper does not necessarily need an extra `ACCESS_BUNDLE_DIR` grant just for this mount.
  The explicit permission also has a matching mount configuration. These findings are source-specific;
  target SELinux/DAC rules and OEM customization still need a live open/read test. [S6]
- In a Stage HAP, `resources.index` is an archive member at its root; in the older FA layout, it is
  `assets/<module>/resources.index`. OpenHarmony's own loader handles either an archive or a standalone
  extracted index. Consequently `/data/bundles/<bundle>/resources.index` is not a universal installed file
  path. [S7:70–76, 132–170]
- `resources/base/element/string.json` is a source-project convention, not the file to assume exists after
  compilation. The resource loader consumes `resources.index`. The public Context explicitly instructs
  applications to use ResourceManager rather than construct paths from `bundleCodeDir`. Direct archive
  parsing is a privileged implementation approach, not a portable public Context contract. [S7; L1:271–284]

This exposes packaged application code/resources, not the target app's private database or message store.
The evidenced mount source is the installation tree, not `/data/app/el2/...` application data [S6].

## 4. Enumeration is the additional work

The complete installed API 23 ResourceManager declaration and the current upstream declaration expose
lookups by ID/name, string arrays, plural resources, rawfile listing, configuration and locale methods;
neither exposes an all-string-name/all-string-ID list [L2, S4]. `getRawFileList` lists **rawfile** resources,
not compiled `element/string` entries [L2:3763–3808; S7:348–387]. Current upstream has
`getResourceName(resId: long): string` since API **26.0.0**, but it still requires an ID and is not enumeration
[S4:3369–3380]. It is absent in the local API 23 file.

Source-backed route: read a permitted HAP, extract its index, enumerate typed entries, then ask the target
module ResourceManager for the current localized strings by those IDs/names. The repository implements both
V1 and V2 index formats; V2 parses a header, keys and typed IDs, then resource items. A robust extractor must
handle format/version, length/offset checks, modules, configuration variants and references rather than
scan printable bytes. Sources: [S7], [S11:77–105, 157–247], [S12:36–52, 202–250], and the V1 parser linked below.

Blindly probing a guessed numeric-ID interval is an incomplete heuristic: the public API gives no range or
end-of-table contract. String-array/plural entries and resource references also need deliberate handling.
This conclusion follows from the lookup-only API and typed index structure [S4, S11, S12].

## 5. HarmonyOS NEXT / the Mate

**For our normally signed Mate app, treat this as unavailable unless Huawei supplies the necessary system
identity/authorization.** A public API level high enough to contain a method is not permission to call it.
Huawei's published permission model distinguishes APL from restricted permissions obtained through ACL
[H1]; its older official rawfile guide explicitly restricts the cross-application Context overload to system
apps [H2]. The current public Context guide describes same-app module access [H3].

The project records Mate 80 / HarmonyOS 7.0.0 / API 26 and rejection of OpenHarmony development signatures,
then installation with Huawei AGC debug profiles (`docs/DEV-LOOP.md:279`). It separately records that the
emulator's system-signing route is not a standard retail-phone installation route (`docs/DEV-LOOP.md:291`).
Nothing inspected establishes that the Mate helper/agent has Huawei-approved system identity,
`GET_BUNDLE_INFO_PRIVILEGED`, or a readable `/data/bundles` mount. No signing profiles or secrets were read.

**What transfers:** the distinction between ordinary/public access and privileged cross-app access is
supported by the Huawei docs. **What is not proven:** exact Mate API 26 implementation, installed-package
layout, SELinux policy, private system-API availability, and whether any authorized Huawei provisioning can
be obtained for this project. OpenHarmony source alone cannot establish those proprietary OS details.
Current Huawei system Context/permission-reference URLs were not retrievable through web tooling; do not
turn that documentation gap into either a claim of universal support or a claim of impossibility for OEM apps.

## 6. Smallest proposed proof of concept and runtime cost

No implementation was made. Proposed first experiment for the device owner:

1. Use the helper's existing **UIAbility**, not a new accessibility ability. Request/grant
   `GET_BUNDLE_INFO_PRIVILEGED`, retain valid system-app identity and `system_basic` APL, and compile against
   matching system declarations. These are requirements from [S1, S5], not solved by a TypeScript cast.
2. Pick one owned fixture with a known module and resource name. Invoke
   `this.context.createModuleResourceManager(targetBundle, targetModule)`, then
   `manager.getStringByNameSync(knownResourceName)`. Compare against the fixture's known literal; record
   error codes and elapsed time. This is **two substantive API calls, approximately 10–20 lines** including
   imports, catch and result checking, plus manifest/signing edits. This estimate is not a built result.
3. Separately list/open the installed target HAP through the helper's `/data/bundles` view and read its
   archive member `resources.index`; report access denial explicitly. About **20–40 lines of probe glue**
   if a ZIP-reader facility is already available. This proves byte access, not complete string enumeration.
4. Only after those probes, implement/version-test an index enumerator and compare its resource list against
   a fixture's source resources, including locale, array, plural and cross-module cases. This is additional
   parser work; there is no honest “five-line enumerate-all-strings” implementation supported by the SDK.
   Use parsed names/IDs with ResourceManager for effective localized values [S4, S7, S11].

Runtime model, **not measured latency**: cold setup per bundle/version/module performs metadata queries,
HAP/index I/O, parsing and resource initialization; cost grows with index size and resource count. Cache the
result keyed by bundle version, module and effective resource configuration, invalidating on app/locale or
relevant configuration changes. A warmed string set needs roughly one hash-set membership operation per
candidate (hashing proportional to text length), with no repeated HAP read/context creation per screen.
If the set lives in the separate helper, batch requests or transfer/cache the set locally; IPC otherwise adds
cost. Memory grows with total retained string bytes and set overhead. No credible phone ms estimate is
available without measurement. Avoid repeatedly constructing contexts: upstream explicitly warns about
resource-query/initialization cost [S3:149–159].

The resource strings can include formatting placeholders; a rendered message can combine a static template
with a private name. Resolve only static values for the feature and do not infer that substituted arguments
are public. `getStringSync` has formatting overloads in the local SDK [L2:2302–2333]. Also, runtime literals,
WebViews and server-delivered labels need not be present in the app's compiled table: absence is not proof of
privacy. These are coverage/semantics limitations, not measured error rates.

## 7. Evidence and reproducibility

Local source shorthand (absolute paths; line references above):

- **L1:** `/home/bogdan/setup-ohos-sdk/linux/23/ets/api/application/Context.d.ts`.
- **L2:** `/home/bogdan/setup-ohos-sdk/linux/23/ets/api/@ohos.resourceManager.d.ts`.
- **L3:** `/home/bogdan/setup-ohos-sdk/linux/23/ets/api/@ohos.bundle.bundleManager.d.ts`.
- **L5:** `/home/bogdan/setup-ohos-sdk/linux/23/ets/api/application/AccessibilityExtensionContext.d.ts:23–30`,
  plus `application/ExtensionContext.d.ts` inheritance from Context.

Primary upstream sources, pinned where possible (read 2026-11-28):

- **S1:** [Full Context declaration](https://github.com/openharmony/interface_sdk-js/blob/8a86234f0d542e5062e24e948652f5a484d90904/api/application/Context.d.ts#L253).
  Also checked [OpenHarmony 6.0 release Context](https://github.com/openharmony/interface_sdk-js/blob/OpenHarmony-6.0-Release/api/application/Context.d.ts#L437), lines 437–523 and 631–648.
- **S2:** [System application Context API documentation](https://github.com/openharmony/docs/blob/f41b9345badd47c7ab0c263344cd7f4b5a549afb/en/application-dev/reference/apis-ability-kit/js-apis-app-ability-application-sys.md#L22).
  [System Context documentation](https://github.com/openharmony/docs/blob/f41b9345badd47c7ab0c263344cd7f4b5a549afb/en/application-dev/reference/apis-ability-kit/js-apis-inner-application-context-sys.md#L139).
- **S3:** [Full application declaration](https://github.com/openharmony/interface_sdk-js/blob/8a86234f0d542e5062e24e948652f5a484d90904/api/@ohos.app.ability.application.d.ts#L146).
- **S4:** [Complete ResourceManager declaration](https://github.com/openharmony/interface_sdk-js/blob/8a86234f0d542e5062e24e948652f5a484d90904/api/@ohos.resourceManager.d.ts).
- **S5:** [Context JS runtime checks](https://github.com/openharmony/ability_ability_runtime/blob/a0047a48162ef9b18dd403c14925058d506c3d0f/frameworks/native/appkit/ability_runtime/context/js_context_utils.cpp#L205): cross-module check 232–238; resource-manager check 336–369; bundle-context check 610–615; system-token check 869–875.
- **S6:** [Modern appspawn mount by APL](https://github.com/openharmony/startup_appspawn/blob/751538e417925348ef212077030f464355da71a4/modules/sandbox/modern/appspawn_sandbox.c#L735), lines 735–748;
  [normal appspawn equivalent](https://github.com/openharmony/startup_appspawn/blob/751538e417925348ef212077030f464355da71a4/modules/sandbox/normal/sandbox_core.cpp#L1351), lines 1351–1363;
  [explicit permission mount](https://github.com/openharmony/startup_appspawn/blob/751538e417925348ef212077030f464355da71a4/appdata-sandbox.json#L885), lines 885–898;
  [path constants](https://github.com/openharmony/startup_appspawn/blob/751538e417925348ef212077030f464355da71a4/modules/sandbox/normal/sandbox_def.h#L159), lines 159–163.
- **S7:** [HAP/index and rawfile loader](https://github.com/openharmony/global_resource_management/blob/beb1acd7f0368f7884d19c1a0e97d16975ea4fb7/frameworks/resmgr/src/hap_parser.cpp#L132).
- **S8:** [Bundle-manager permission enforcement](https://github.com/openharmony/bundlemanager_bundle_framework/blob/7865b761797896f384e9465298014cdb541cb73e/services/bundlemgr/src/bundle_mgr_host_impl.cpp#L408);
  [Context metadata and resource load path](https://github.com/openharmony/ability_ability_runtime/blob/a0047a48162ef9b18dd403c14925058d506c3d0f/frameworks/native/appkit/ability_runtime/context/context_impl.cpp#L630), lines 630–665, 762–786, 1054–1080.
- **S9:** [FA getResourceManager implementation](https://github.com/openharmony/global_resource_management/blob/beb1acd7f0368f7884d19c1a0e97d16975ea4fb7/interfaces/js/kits/src/resource_manager_napi.cpp#L89).
- **S10:** [HapModuleInfo.codePath](https://github.com/openharmony/interface_sdk-js/blob/8a86234f0d542e5062e24e948652f5a484d90904/api/bundleManager/HapModuleInfo.d.ts#L317).
- **S11:** [V2 index parser](https://github.com/openharmony/global_resource_management/blob/beb1acd7f0368f7884d19c1a0e97d16975ea4fb7/frameworks/resmgr/src/hap_parser_v2.cpp#L77),
  [V1 parser](https://github.com/openharmony/global_resource_management/blob/beb1acd7f0368f7884d19c1a0e97d16975ea4fb7/frameworks/resmgr/src/hap_parser_v1.cpp).
- **S12:** [Index structures](https://github.com/openharmony/global_resource_management/blob/beb1acd7f0368f7884d19c1a0e97d16975ea4fb7/frameworks/resmgr/include/res_desc.h).
- **H1:** [Huawei permission model: APL and ACL](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/app-permission-mgmt-overview).
- **H2:** [Huawei V14 rawfile guide](https://developer.huawei.com/consumer/en/doc/harmonyos-guides-V14/rawfile-guidelines-V14/) — older official documentation, retrieved as indexed search text; not a live Mate API guarantee.
- **H3:** [Huawei current Context guide](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/application-context-stage).

Verification: source declarations, permission JSON and runtime code were read using `nl -ba`, `sed`, `grep`
and Python `urllib.request`; official Huawei docs were checked with web search/open. `rg` was unavailable
inside the new worktree shell, so searches there used `grep`. No execution claim or test pass is made for the
proposed device code. Report-only whitespace/source-reference checks are recorded in the final handoff.

Open questions for orch2: whether to assign the two small Oniro probes; whether Huawei can authorize the
needed Mate system identity; and whether membership provides any gain after collision cases and unseen-app
evaluation. The source results justify a bounded feasibility probe, not a paper claim of perfect provenance.
