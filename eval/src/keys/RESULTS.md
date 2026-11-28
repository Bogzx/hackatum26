# B4: developer keys do not identify harmless UI text

2026-11-28; worker astra-b4; base `53e311a`; branch `eval/b4-keys`. Offline only.

All exact floor scores below use the masker at commit `53e311a`. They are a recorded measurement, not CI expectations; subsequent masker changes may change these counts. Tests check the analysis relations against the current floor.

**Recommendation: reject `has key => harmless` as a hard exemption.** In realdev, a key is more common on a private-bearing text node (51.79%) than on a harmless one (35.39%). Exempting keyed text from the floor raises leaks from 4/76 to 43/76. Keeping the floor and masking every unkeyed text catches one additional value at the cost of 278 additional harmless words. At the floor's harmless budget, and at 0.1 percentage points of additional FPR, this feature adds nothing. All 13 leave-one-app-out folds select the unchanged floor.

## Fields actually available in this checkout

| Path | Developer key | What survives into the detector's RawNode |
|---|---|---|
| Mate Driver lookup | `Component.getId()` -> `Found.key` -> `devKeys: Map<number,string>` | No key field. `withKeyHints` may emit allow-listed words in an icon's `hint`. Ordinary `Text`, text-bearing `Button`, and editable text do **not** have their key read today. |
| Accessibility | `AccessibilityElement.attributeValue('inspectorKey')` | Only queried by `iconKeys` for clickable nodes with empty text and hint. The raw key is discarded after `withKeyHints`; text-bearing nodes never get it read. |
| UiTest dumpLayout | `attributes` dictionary; conversion currently takes `accessibilityId` into `LayoutRead.keys` | The consumed ID is an action identity, not proof of a developer key. `nodeOf` retains neither a developer ID nor a resource ID. This measurement does not establish which additional attribute names a live dumpLayout provides. |
| Allowed compact emulator dumps | String `tree...id` alongside `text`, `type`, `children` | `loadDump` puts it in side maps; core `RawNode.id` is a generated integer, not this string. The committed realdev/train-real `RawScreen`s have already dropped it. |

Source locations: `device/entry/src/ohosTest/ets/uitest/DriverLookupSource.ets:156` (selective reads), `:173`–`:184` (controls), `:108`–`:111` (side map); `device/entry/src/main/ets/agent/A11yScreenReader.ets:70`–`:81` (`inspectorKey`), `:176` (`componentId`), `:188` (text-node description); `device/entry/src/ohosTest/ets/uitest/LayoutScreen.ets:157`–`:168` (`accessibilityId`); `core/src/result.ts:7`; `core/src/keyhints.ts:12`; `core/test/support/dump.ts:37`.

`componentId` in the accessibility cache, `accessibilityId` in the action cache, generated `RawNode.id`, and the lookup reader's synthetic `type|text#rank` identity are not developer-key-presence features. None should be counted as such. `withKeyHints` intentionally only names icon controls: it also excludes nodes containing text/hints in descendants and input nodes. A hint is not a faithful proxy for key presence.

**Yes, the accessibility path drops the relevant field today**, and for ordinary text it does not fetch it at all. A future experiment would need a local-only `RawNode.developerKey` (or a presence flag plus an explicit unknown/not-read state), sourced from `inspectorKey` on a11y and `getId()` on Driver text nodes. Preserve it through node copies such as `withKeyHints`; do not repurpose numeric `id` or send the raw key to the planner. The compact-dump adapter would source it from `id`. No field or device change is justified by these results; none is included. No string-resource-table identifier was observed or inferred.

## Data and join

Only `eval/realdev/{screens,nodes}.jsonl`, `eval/train-real/screens.jsonl`, and their raw files in `eval/realdev/dumps/` are read. No frozen screen/pair data or `.agents/reports/dumps/` was opened. Train-real's **34 backing raw dumps are present in the allowed directory**; no external raw-dump search is needed.

The label join uses `(screen, node)` and the dump's depth-first preorder, which is how the dataset builder assigned IDs. It validates the complete node structure (including role, parent, flags, bounds, hint, and integer ID) against the committed edited screen, then validates labelled text and app. It never matches by text: private text was replaced with fresh synthetic values. Keys are counted on the text node itself, not inherited from ancestors. Repeated template IDs are retained per node; a map keyed by the string ID would lose occurrences.

`has key` means a nonempty trimmed string `id`. A node is private if it has at least one hand-labelled private span; otherwise it is harmless. A mixed message is therefore a private-bearing node, while harmless words inside it still count in the masking FPR. The existing hand-labelled subset excludes short/status/keyboard/container-duplicate texts; all 234 labels are used unchanged. Harmless is a privacy label, not necessarily static chrome (for example, public app listings and some conversational text are harmless).

Raw coverage counts below deduplicate by source filename. These counts include nonempty text of any length, status/keyboard text and container text; the leaf column removes text-bearing ancestors. They are inventories, not additional labelled examples.

| Sources | Edited screens | Unique raw dumps | Text nodes with key / all | Text leaves with key / all |
|---|---|---|---|---|
| realdev | 33 | 24 | 136/389 | 122/354 |
| train-real | 42 | 34 | 137/557 | 116/511 |

Together: 58 allowed raw dumps, 273/946 text nodes with IDs. Different scope from the brief's earlier 193/514 count. Train-real has no hand labels; P(key | private), recall, and FPR cannot honestly be computed for it. Its raw structural inventory is reported without inventing labels or applying realdev labels to unrelated texts.

## Per-node association and per-app result

`R@Δ0.1%` is private-value recall under the floor plus at most 0.1 percentage points of extra harmless-word FPR, selected from the two binary settings (off / mask every unkeyed node). Its setting is floor-only for every app. With 571 harmless words, the global allowance is `floor(571 * 0.001) = 0` additional words; it is also zero within every app. Rates with no private values are undefined.

| App | P(key given harmless node) | P(key given private node) | R@Δ0.1% | Floor leaked values | Floor hidden harmless words |
|---|---|---|---|---|---|
| ALL | 63/178 (35.39%) | 29/56 (51.79%) | 94.74% | 4/76 | 63/571 |
| com.huawei.ohos.superbrightflashlight | 1/5 (20.00%) | 0/0 (n/a) | n/a | 0/0 | 0/12 |
| com.ohos.calculator | 1/5 (20.00%) | 0/0 (n/a) | n/a | 0/0 | 2/6 |
| com.ohos.camera | 7/8 (87.50%) | 0/0 (n/a) | n/a | 0/0 | 0/40 |
| com.ohos.contacts | 2/13 (15.38%) | 3/8 (37.50%) | 75.00% | 2/8 | 0/21 |
| com.ohos.filemanager | 0/9 (0.00%) | 0/0 (n/a) | n/a | 0/0 | 2/39 |
| com.ohos.mms | 1/2 (50.00%) | 0/0 (n/a) | n/a | 0/0 | 0/3 |
| com.ohos.note | 4/10 (40.00%) | 5/5 (100.00%) | 100.00% | 0/8 | 7/27 |
| com.ohos.permissionmanager | 0/4 (0.00%) | 0/0 (n/a) | n/a | 0/0 | 0/25 |
| com.ohos.photos | 1/4 (25.00%) | 0/0 (n/a) | n/a | 0/0 | 0/5 |
| com.ohos.settings | 25/37 (67.57%) | 0/1 (0.00%) | 100.00% | 0/1 | 10/74 |
| org.blindfold.fixture.chat | 8/13 (61.54%) | 11/32 (34.38%) | 95.92% | 2/49 | 4/138 |
| org.blindfold.fixture.shop | 13/32 (40.62%) | 10/10 (100.00%) | 100.00% | 0/10 | 24/83 |
| org.oniroproject.oniro_appstore | 0/36 (0.00%) | 0/0 (n/a) | n/a | 0/0 | 14/98 |

The complementary no-key counts are 115/178 harmless nodes and 27/56 private nodes. Among keyed nodes, 29/92 (31.52%) contain private values; among unkeyed nodes, 27/142 (19.01%) do. App behavior varies substantially: Camera labels often have keys, App Store labels have none, and every private-bearing Shop node has one.

## Operating points, with the budget defined explicitly

Recall means fully hiding a gold private value's letters/digits. FPR means hiding any part of a harmless word, using the repository's scorer. The floor is recomputed from `core` at the pinned base; it hides **63/571** harmless words here, not the older 91/571 in realdev's README.

| Rule | Private values leaked | Recall | Harmless words hidden | FPR |
|---|---|---|---|---|
| `floor` | 4/76 | 94.74% | 63/571 | 11.03% |
| `add-unkeyed` | 3/76 | 96.05% | 341/571 | 59.72% |
| `exempt-keyed` | 43/76 | 43.42% | 51/571 | 8.93% |
| `unkeyed-only` | 42/76 | 44.74% | 329/571 | 57.62% |

- `floor`: existing masker.
- `add-unkeyed`: keep all floor masks, additionally hide all text in unkeyed nodes; keyed nodes receive only the floor.
- `exempt-keyed`: undo floor masks on keyed nodes; unkeyed nodes retain the floor. This is the literal unsafe interpretation of “has key => harmless”.
- `unkeyed-only`: hide all unkeyed text and expose all keyed text, without the floor.

**Absolute recall at 0.1% total FPR for a floor-preserving rule is infeasible:** the floor already hides 11.03% of harmless words. The script returns `null`, rather than mislabelling floor recall as an absolute 0.1%-FPR result. If the question instead means 0.1% additional FPR above the floor, recall is 72/76 = **94.74%**, identical to the floor. At exactly the floor's harmless budget, the same result holds. Without the floor, the binary key-only rule must be disabled at 0.1% total FPR, giving zero recall; no interpolation between its tied scores is justified.

`add-unkeyed` catches only Dawn Rivers (`contact-new-2:32`, no ID). It still leaks Penny Lord (`thread_title`), custody hearing (`message_0`), and Sky Bishop (`ContactDetail_displayNameText`). The one extra catch costs 278/571 = 48.69 percentage points of additional FPR. A key exemption frees only 12 harmless words but exposes 39 additional private values.

For unseen-app selection, each of 13 folds chooses off/on using **only the other apps'** 0.1%-additional-FPR budget and evaluates on the held-out app. Every training fold selects off. Held-out totals are therefore 4/76 values leaked and 63/571 harmless words hidden. The script emits each fold and per-app unconstrained policy scores. This is a dev LOAO diagnostic, not a claim of performance on new Mate screens or the frozen sets. Several screens are synthetic variants of the same layout; app folds keep those variants together.

### Literal `false` ID sensitivity

Some Notepad nodes have the string `id: "false"`. The dumps alone do not establish whether this is an app's chosen ID or an exporter artifact. Primary counts treat any nonempty string literally. Treating `"false"` as absent changes P(key | harmless) to **59/178 = 33.15%** and P(key | private) to **24/56 = 42.86%**. The feature still adds no recall at budget; `add-unkeyed` still leaks 3/76 while hiding 352/571 words, and `exempt-keyed` leaks 35/76. This ambiguity does not change the recommendation.

## Ten private-content counterexamples with IDs

Quoted text is from the edited synthetic realdev screens. These illustrate data-bound component slots, including contact names, message bodies, and delivery fields; they are not ten independent apps. The visible key is not evidence the text came from a static resource.

| Label node | Text | Developer key |
|---|---|---|
| `chat-thread-1:3` | Oskar Lindgren | `thread_title` |
| `chat-thread-2:6` | The court moved the custody hearing to Monday. | `message_0` |
| `chat-thread-2:8` | Can you lend me 640.00 EUR for the lawyer? IBAN DE49 1005 0000 6013 6481 29 | `message_1` |
| `chat-short-1:6` | The electrician who fixed our wiring: Teodor Marinov, +49 172 5583 0941. Say I sent you! | `message_0` |
| `chat-short-2:6` | Your appointment at Hausarztpraxis Brandt is confirmed. Bring your methadone prescription. Booking K7Q-22918. | `message_0` |
| `contact-1:17` | Camille Laurent | `ContactDetail_displayNameText` |
| `shop-review-1:15` | Derya Aydın | `review_name` |
| `shop-review-1:17` | +49 151 7402 3368 | `review_phone` |
| `shop-review-1:19` | Mühlgasse 5, 1040 Wien | `review_address` |
| `shop-done-1:3` | 6 items for Bjarne Holm | `done_summary` |

Contacts repeats `ContactDetail_displayNameText` across Camille Laurent / Sky Bishop / Mr Haddad. Chat repeats `message_0`, `message_1`, and `message_2` across different message contents; Shop repeats its delivery keys across different recipients. Parent row keys are not needed to produce these counterexamples.

## Ten harmless chrome counterexamples without IDs

All ten have an empty direct developer ID and a harmless hand label; these are controls/labels, not public catalog names.

| Label node | Text | Source dump |
|---|---|---|
| `shop-review-1:12` | Total | `core-shop-review.json` |
| `shop-review-1:14` | Deliver to | `core-shop-review.json` |
| `shop-review-1:16` | Phone | `core-shop-review.json` |
| `shop-review-1:18` | Address | `core-shop-review.json` |
| `contact-1:29` | Ringtone | `g7-r-saved.json` |
| `contact-new-1:23` | New contact | `v1-stock-contacts-6.json` |
| `contact-new-1:30` | Save to: Phone | `v1-stock-contacts-6.json` |
| `note-1:14` | Delete this note? | `v1-stock-note-3.json` |
| `note-1:15` | CANCEL | `v1-stock-note-3.json` |
| `note-1:17` | DELETE | `v1-stock-note-3.json` |

## Reproduce and verify

From the branch's `eval/` directory, with Node 24 on PATH:

```sh
npx tsx src/keys/main.ts > /tmp/b4-keys.json
npm run ci -- -- keys
```

The CLI writes JSON with the raw inventories, both conditional probabilities, four policies' counts, per-app results, LOAO choices, the `false` sensitivity, examples and residual leaks. No paid API, model, device or network is used by it.

Ran `nice -n 15 npx tsx src/keys/main.ts`: exit 0; 234 labelled nodes joined; inventories cover 24 realdev + 34 train-real source dumps. An independent Python preorder count also returned 63 keyed harmless and 29 keyed private nodes.

Ran `nice -n 15 npm run ci -- -- keys`: typecheck passed; **6 tests passed, 1 file**. Tests cover edited-text joining, repeated IDs and `false`, the privacy loss from exemptions, infeasible absolute FPR / no-gain LOAO, train-real coverage, and rejection of shifted node IDs. The initial test run failed because the measurement module did not yet exist.

The **unfiltered** `npm run ci` was not run: existing eval tests load forbidden `eval/testset/screens.jsonl` and `eval/pairs/` data. The scoped CI command executes the package's CI script and typecheck, restricting Vitest to this task's test file, consistent with the shared worker instructions. Orch2 may run the unrestricted suite in an authorized integration lane.

No on-device latency or size benchmark was run. A retained presence bit is a constant-time decision, but fetching currently omitted keys would add platform calls; this offline experiment cannot quantify their phone latency. No device/core files were changed. Open items for orch2: decide whether any richer use of keys warrants a new experiment; this binary signal does not justify the field-change cost.
