# Run evidence

The tables behind the claims in the README, DEMO.md and KNOWN.md. They come from the working reports of the agents that
ran the checks; those reports are not in the repository, so the numbers are copied here with their commit, date and
planner. All data is synthetic. Times are wall clock on the Oniro emulator or the Huawei Mate 80 unless it says
otherwise. Dates are 2026-11-28 or 2026-11-29, EET.

## Sweep 4 on the freeze code (`f1ed8d5`)

2026-11-29 03:28-03:38, emulator at 3072M, one `scripts/e2e-emulator.sh` run per golden path. The device code, core,
fixtures, gateway and scripts of `f1ed8d5` are identical to the freeze commit `e6dfa15`. The build and the on-device test
build had 0 errors.

| Golden | Planner | Result | Time | Steps | Guest memory free | Leaks |
|---|---|---|---|---|---|---|
| 1 | script | PASS | 32 s | 9 | 1528 MB | none |
| 2 (House Rules off) | script | PASS | 28 s | 9 | 1538 MB | raw IBAN present, as expected |
| 3 | script | PASS | 28 s | 9 | 1518 MB | none, IBAN not in the chat |
| 4 | script | PASS | 38 s | 4 | 1544 MB | none |
| 5 | script | PASS | 39 s | 16 | 1399 MB | none |
| 6 | script | PASS | 34 s | 9 | 1401 MB | none |
| 7 | script | PASS | 60 s | 10 | 1341 MB | none |
| 9 | script | PASS | 67 s | 10 | 1316 MB | none; the import saved 7 details |
| 9 | live, `deepseek-flash` | PASS | 79 s | 11 | 1291 MB | none; the import saved 7 details |
| 7 | live, `deepseek-flash` | PASS | 68 s | 10 | 1311 MB | none |

Live spend $0.0228 (21 calls, cap $0.03). Device test suites after the goldens: 73 run, 0 failures, 0 errors
(AgentScreenBus 21, HouseRules 18, UserChannelForeground 8, PhotoImport 19, PhotoJunk 3, PhotoText 4).

## The stage emulator at the freeze (`e6dfa15`)

2026-11-29 05:00-05:08. Instance 1 restarted at 3072M and `scripts/demo.sh --planner deepseek` brought up the install and the
gateway (plan-v11, spent $0 of a $1.00 cap): 24 s, extension connected, banners on.

| Check | Result |
|---|---|
| Golden 7, script | PASS 63 s (guest free 1697 MB), no leaks |
| Golden 9, script | PASS 70 s (guest free 1405 MB, 7 details), no leaks |
| make-id with piped answers (made-up judge Strauß-Kühne), then Add from photo by hand | exit 0; review "Save 7 of 7"; surname STRAUß-KÜHNE with "✓ Matches the machine-readable lines"; read in 7.1 s; backed out without saving |
| `demo.sh --reset` | exit 0 in 20 s; the sessions list was empty; the panel read "Waiting for the agent's first request" |

The Mate and its gateway were not touched. No live spend.

## Post-batch check with the machine-readable name check (`05fdb05`)

2026-11-29 02:50-03:00, emulator, no live spend. The build and the on-device test build had 0 errors. Golden 9 with a made-up
ß judge card (surname Weißhaupt, machine-readable lines WEISSHAUPT): the phone read WEIßHAUPT with "✓ Matches the
machine-readable lines" and the scripted golden 9 passed (67 s) with none of the card's values in the recordings. (One
earlier run of that card failed because of the driver.)

| Commit | Golden | Planner | Result | Time | Guest memory free |
|---|---|---|---|---|---|
| `05fdb05` | 9 | script | PASS, 7 details saved | 68 s | 1155 MB |
| `05fdb05` | 7 | script | PASS | 61 s | 1077 MB |
| `05fdb05` | 9, ß judge card | script | PASS | 67 s | - |

## Huawei Mate 80

2026-11-28, `origin/main` at `91a2191`, live model (`deepseek-flash`), through the UiTest runner started from the laptop
that hosts the Mate, with the phone's real app list. All three passed.

| Golden | Result | Time |
|---|---|---|
| 7 (plumber into Contacts) | PASS, real name and number saved, 0 private values in the recordings | 124 s |
| 3 (injected message) | PASS, the wrong-field value refused, the IBAN only in the IBAN field | 90 s |
| 1 (pay the invoice) | PASS, review screen with the real values | 75 s |

`scripts/phone-demo.sh deploy` ran on that host with every check ok (main `0bdab41`: exit 0 in 49 s; a later redeploy with a
build on `a765ea7`: exit 0 in 147 s). Typing takes 9 to 22 s per field (Contacts 22.8 s on average, the bank form 12.0 s).

## Huawei Mate 80, 2026-11-29

09:20 EET, main `d4627db` installed with E9 inside `agent.hap` (`pii.ms` 1,179,072 B). By hand on the Mate: "+" > My
phone > Download > the generated specimen card. The review read 7 of 7 fields in 4.1 s; surname and given names matched
the MRZ; Save showed "Saved 7 details" (screenshots checked). No agent task ran with this build: golden 9 (the check-in
form fill) has not run on the Mate, and E9 has not masked an agent's screen there. Screenshot of the review:
[img/mate-id-scan.jpeg](img/mate-id-scan.jpeg).

## ID-scan stage rehearsals

Instance with 3072M, made-up judges, the gateway pointed at by one short "wait" task, live model `deepseek-flash`.

| | Rehearsal 1 (main `e497f80`, 01:32) | Rehearsal 2 (`c08f3ff`, 01:44) | Rehearsal 3 (`953470b`, 03:04, two judges in a row) |
|---|---|---|---|
| Panel Ctrl+F | 0 hits for 13 typed and generated values | 0 hits for 17 strings | 0 hits for judge A's 12 strings and judge B's 10 (+3 of A's) |
| Gateway recordings | - | no hit (grep over the recordings) | no hit (grep over the recordings) |
| Live spend | $0.0123 (cap $0.02) | $0.0141 (cap $0.02) | $0.0136 (cap $0.03) |
| Reading the photo | 6-8 s (a bare spinner) | 8.2 s (boxes line by line) | 8.2 s, the list fills while reading |
| Banner after Start | 13 s | - | 13 s (A), 9 s (B) |
| Start to done | 40 s (10 steps) | - | 40 s (A), 30 s (B) |
| Finding | all 7 fields exact | ß read as B (WEIBMÜLLER), saved and typed | ß surname came back as GROßKOPF with the check mark (#540); judge B's 7 details replaced judge A's, 5 rows said "Replaces" |

Rehearsal 3's steps: `make-id` with piped answers 0.27 s and 0.33 s; the picker taps about 14.5 s (scripted); `demo.sh
--reset` 17-18 s; `install-demo.sh` 19 s; emulator restart 14 s. The vault held 7 rows after each save, not 14.

## Two judges, one cloud view

From rehearsal 3, task "check me in at the hotel", two made-up judges with different names, birthdays, document numbers and
addresses. Gateway records compared step by step with the session id removed.

| Session | Requests | Model calls | Cache hits | Model cost |
|---|---|---|---|---|
| wait (points the app at the gateway) | 2 | 2 | 0 | $0.0022 |
| judge A check-in | 10 | 10 | 0 | $0.0103 |
| wait | 2 | 0 | 2 | $0 |
| judge B check-in | 10 | 1 | 9 | $0.0012 |

Steps 1 to 9 of 10 were byte-identical for the two judges: same task text, same screens, same handles
(`<DETAIL_1>` to `<DETAIL_7>` with the same labels). Step 10, the check-in review, differed in one number: the address box
was 227 px wide for A and 236 px for B. That changed the cache key, so step 10 was a real model call for B. The masked text
keeps the bounds of the real text, so the cloud learns roughly how long a value is ([KNOWN.md](KNOWN.md)). Do not call the
requests fully identical.

## Add from photo, break tests

Cases from device-a11y's break tests, with what the phone showed (nothing was saved unless it says so).

| Case | What the phone showed | Verdict |
|---|---|---|
| Picker cancelled | back on My details, nothing changed | OK |
| Photo with no text | "No labelled fields found in this photo." | OK |
| Insurance specimen | 8 fields, all exact | OK |
| Screenshot of Demo Chat | offered "Demo app, synthetic data" = "Landlord" | junk field offered |
| ID rotated 90° | "No labelled fields found" | honest, no hint to rotate |
| ID rotated 180° | 2 fields of upside-down garbage | garbage offered |
| ID with perspective (tilted) | 5 fields, surname line used as a label, value misread | wrong |
| ID at 12° on a table (photo-like) | 2 fields: surname and a date misread | wrong |
| 25% resolution, 35% + JPEG q40 + blur, blur 0x4 | wrong labels and values, some merged | wrong |
| Clean ID imported and saved twice | 7 fields exact both times; the second import replaced the first | OK |

Orientation check (vision, 2026-11-29 about 01:45, scratch probe, no PR): a specimen ID read upright gave 21 boxes, 21
horizontal, 7 fields, mean confidence 0.989. Turned 180° it gave 16 lines kept, mean confidence 0.664 and 2 garbage
fields; turned 90° or 270° it gave 0 horizontal boxes and 0 fields. Thirty made-up IDs read upright had mean confidence
0.966-0.988 and turned 180° 0.626-0.691. At 2048M, a long-running emulator had its system UI (sceneboard) killed during the
import (out of memory); at 3072M no import failed, and the file picker opened in about 2 s in 18 of 18 cold tries at 2048M and 3072M.

## ID scan, 12 made-up people

idcard's table, scripted golden 9 on a build with #522 and #523 before their merge (run 20261128T232326Z). 7 of 12 came
out with every field exact. The failures were OCR letter misreads: ß as B (JÖRG WEIß), Ø and Å as O and A (SØREN
ØSTERGÅRD), Ş as S (AYŞE ÇELIK), Ị and Ễ as I and Ê (THỊ LAN NGUYỄN), and for one person a document number read with O for
0, which make-id no longer prints. Live (deepseek-flash, cap $0.05, $0.0133, 12 model calls), 3 of the 12 people: person 12 PASS;
person 1 failed only on a false leak flag (a word inside a bundle name), all fields exact; person 6 gave the same
fields as its scripted run. One owner question in every run.

## Agent Assistant icon on the Mate

device-app saw the Agent Assistant icon open nothing on the Mate: Huawei's EcologicalRule blocks the app-to-app jump
(sceneCode 12200) for debug-signed third-party apps, and an AppGallery page was swapped in. The shell (`hdc shell aa start`)
is exempt, and the agent screen opens from the recent apps list or from the laptop (`aa start -U blindfold://agent -A
ohos.want.action.viewData`). The system shows one launcher icon per bundle; a second entrance is a static shortcut.
