# Known issues and limits

State them plainly. The submission text and the demo script are written from this file.

State on 2026-11-29.

## Not built

House Rules is meant to protect any agent. It and our demo client, Agent Assistant, ship in one app; another agent
plugs in as an HTTP planner through two routes ([AGENT-INTERFACE.md](AGENT-INTERFACE.md)), but an agent running on
the phone itself would need a system service that is not built. Also not built, although the
[design](idea/BLINDFOLD.md) describes them: wireframes sent from the phone and typed questions about hidden values. Prebuilt
HAPs are published in the release
[`v0.1.0-hackatum`](https://github.com/Bogzx/hackatum26/releases/tag/v0.1.0-hackatum).

Not run on the Mate yet:

- Golden path 8, a dinner invitation into the Mate's stock Calendar. Its host e2e test is on `main`
  (`gateway/test/e2e/golden-8.test.ts`, on the Mate's real Calendar dumps).
- Golden path 9, the agent filling the check-in form from the ID card, and E9 masking an agent's screen. On the Mate
  (build `d4627db`, 2026-11-29) only the ID scan ran, by hand: 7 of 7 fields read in 4.1 s and saved
  ([RUNS.md](RUNS.md#huawei-mate-80-2026-11-29)).

Partly built:

- **On-device PII model.** The phone runs a small MindSpore Lite detector, E9 (2 layers, 32 wide, 4-bit weights, 1.18
  MB `pii.ms`), on words the rules let through, and it can only add masking (#151, #170). The file is not in git:
  without `scripts/fetch-model.sh` before the build, the rules and word lists do all the masking. The model removes 3
  of the 11 non-clock leaks on the frozen set (8 of 160 at `5fd5a84`, 58 of 584 harmless hidden) and changes nothing
  on realdev. Still missed on the frozen set: the names Will Young, Mark Rich, May Green and Mrs Price, the phrases
  "HIV test", "couples therapy" and "parole officer", and the ID "AB 12 34 56 C". The labels are an AI agent's. On the
  emulator it loads in 5 ms and costs about 2.8 ms per candidate (median 75 ms per screen); goldens 1, 3, 7 and 9 pass
  with it. On the Mate it is inside the installed build, but it has not masked an agent's screen there yet. A
  candidate very close to the threshold can flip between runtimes. With a random placeholder model it cost about 9.6 ms per candidate on the emulator, up to about 445 ms for a screen with 48
  (#170).

## On a Huawei phone

On retail HarmonyOS 7 (Huawei Mate 80, API 26) a third-party app gets no accessibility extension, so the way House
Rules reads and operates the screen on the Oniro emulator does not work there.

- Installing the app with the accessibility permission in a debug profile fails (error 9568289). AppGallery Connect
  refuses to grant it: "check aclPermissionList failed, exist permission not in support scope". The same happens for
  the two permissions the setup helper needs.
- The phone's Settings offer no way to turn on a third-party accessibility service, and Huawei's API reference says of
  the calls our extension uses that the capabilities are "no longer available in the system".
- On 2026-11-28 the Huawei mentors confirmed that nothing can be done about this at the event.

On the Mate the route is a UiTest runner instead: House Rules and the agent loop run inside the app's test package,
started from a laptop with `scripts/phone-runner.sh` (`aa test`), and masking still happens on the phone.

Current result: at `91a2191`, goldens 7, 3 and 1 passed on the Mate with the live model and the phone's real app list
(run table in [RUNS.md](RUNS.md#huawei-mate-80)).

The earlier run on the Mate on 2026-11-28, on a build of `035a409`:

- Golden path 1, scripted, passed (66 s, 0 private values in the recordings).
- Golden path 3 with the live model passed (96 s, one approval, the wrong field refused, 0 private values).
- Golden path 7 with the live model saved the contact with the real name and number, with 0 private values in the
  recordings. The driver's check failed because it expected the emulator's Contacts layout; #309 adapts it and has not
  run on the Mate.
- Golden path 7 with the emulator's scripted plan failed: the Mate's Contacts has other field hints.
- These runs used a test build with a fixed app list, because inside the test process the runner saw none of the
  user's apps. #306 has the laptop pass the app list in; it is verified on the emulator only.

Limits of this route:

- It needs a laptop to start and hold the runner.
- Typing is slow: 9 to 22 s per field, including the wait and the next screen read. Other actions with their read
  took 2.5 to 9 s.
- Screens are flat: no containers and no clickable rows. Switches, check boxes, radios, sliders and icon images with a
  developer key are read since #279, tested on the emulator, not on the Mate.
- Text in photos has not been read on the Mate.
- Status bar texts, such as the clock and battery level, are read with the screen.
- In a probe one read took 1.2 to 1.6 s on the demo chat and bank form, 2.0 s on the Settings home and 3.8 s on the
  new contact form.

We found no API for a third-party quick-settings tile on either HarmonyOS 7 or the Oniro emulator, so the Blindfold
switch is only in the app.

- The Agent Assistant icon opens nothing on the Mate: Huawei's EcologicalRule blocks the app-to-app jump (sceneCode
  12200) for debug-signed third-party apps. The agent screen opens from the recent apps list or from the laptop
  (`aa start -U blindfold://agent -A ohos.want.action.viewData`). The owner kept both icons (2026-11-28 21:43). Source:
  [docs/RUNS.md](RUNS.md#agent-assistant-icon-on-the-mate).

## Open problems

A cross-model code review on 2026-11-28 found 13 issues. Twelve are fixed on `main` (pull requests #53, #54, #56, #57,
#65 and #69), among them private values written to the system log and an approval that opened behind the app in front.
The thirteenth, values typed into the wrong app, is narrowed by #54 and described under the privacy limits below.

- When a task ends, the phone stays in the app where it ended. The result is on the phone app's screen, which you have
  to open.
- For an approval or a question, the phone app brings itself to the front and afterwards reopens the app that was in
  front. Both go through the launcher by tapping an icon at its position. Before the tap it checks that the launcher
  window it read is still in front. A window that appears between that check and the tap would still receive the tap.
  In one live run, before this check existed, such a tap pressed the demo bank's "Confirm transfer".
- Taps, scrolls and typing check the app and the field as the last step before the touch (#73, #95). The check and
  the touch are still two operations, so the race is narrowed, not closed.
- If the app cannot be reopened after you approve a value, the value is not typed, but the refusal wrongly says
  "the user did not approve" (#91).
- Screen reads can be slower than the agent's time budget on the emulator. After a cold start of Settings, and while
  the dark theme is redrawn, element queries took 0.7-1.6 s each, so reads timed out and golden path 4 ended with
  "could not read the screen" in about 1 of 3 runs. Since #98 the agent tries a failed read 4 times in all (about
  17.5 s at worst) instead of twice. On the emulator with that change, 3 of 3 cold-start runs of path 4 and one run of
  path 1 passed; in one of them the read after the tap on Dark took 15.5 s and needed the fourth attempt. A screen that
  still cannot be read after 4 attempts ends the task with `observe_failed`.
- After a full on-device test run (`oniro-app test`), the system launcher (`com.ohos.sceneboard`) can restart while
  the next task lists the apps, and the task ends with "apps unavailable". Run the golden paths before
  `oniro-app test`, or start the task again.
- The on-device `SettledRead` test failed in 1 of 3 full suite runs.
- The on-device test `shows_every_event_the_extension_sends_and_ignores_its_debug_replies` failed at its first bus
  delivery (4 s timeout) in 2 of 7 runs on instance 5 and passed in the others; we have not found the cause.

## Limits of the privacy boundary

- The phone app takes a task, Blindfold off, a gateway address or debug commands from launch parameters only when the
  system's caller uid is root (0) or the shell (2000) (#120). Any process running as root or shell can still do this;
  on a device that means someone with `hdc` access.
- On a [frozen test set](../eval/testset/README.md) of synthetic private values on real Oniro screens (308 text nodes,
  55 screens, 10 apps), the rule and word-list masker let through 22 of 179 values at the set's freeze (#123). At the feature freeze, commit
  `5fd5a84`, it lets through 30 of 179: 19 are clock times only, which stay readable on purpose (below), and 11 of 160
  are other values, 6 of them among the 26 names made of common words. It hides 57 of 584 harmless words (9.8%;
  `npm run testset:score`). On realdev, a development set of real screens labelled by the masker agent (an AI coding agent that also wrote the rules being scored; no person checked the labels), it lets through 21 of 76 (3 of
  63 excluding clock times) and hides 51 of 571 (8.9%; `npm run realdev:score`).
- Clock times are not masked (owner, 2026-11-28): the agent has to read an event's time to set a time picker, and a
  time of day alone says little about anyone. Dates stay masked. Both labelled sets count times as private, so the
  counts above include them: 30 of 179 (testset) and 21 of 76 (realdev), against 11 of 160 and 3 of 63 without. Every
  clock-time value is a message, note or photo time, or the time half of a date and time.
- Names, phone numbers, addresses, emails and amounts go into a field of their own kind in any app without asking.
  An injected message that leads the model to another app's "Phone" field gets the phone number typed there. The same
  holds for a text area whose own placeholder says "Phone" (owner, 2026-11-28: a text area takes the kind its own
  hint names, so Calendar's Location takes an address); a Search box or a rich-text editor stays what it is. IBANs, card
  numbers and saved details ask before each app they go into, password-field values too; a yes lets that value into
  that app for the rest of the task (#283, #313, #332).
- The owner is asked nothing else (owner, 2026-11-28: one popup, risky case only). A value read from a screen is
  refused without a question in a search, message, password or unknown field; a value the owner wrote into the task
  goes there as the task says. An IBAN read from a photo whose checksum fails is refused.
- The panel shows only the newest session. Earlier sessions are recorded in the gateway's data but are not on screen, so a
  judge cannot compare two runs side by side in the panel (the side-by-side view and the search box are gone). The panel
  is a live twin of the phone: one phone screen at true layout with placeholders as tags, a ring on the action, a
  caption of what the agent did, step dots and a Live button; the raw request and every request's text are collapsed,
  and Find (Ctrl+F) still finds every placeholder.
- The twin draws the screen data the cloud gets, which has no colours, images or status bar, so it shows layout and text
  only and does not look like the real screen.
- The ID-scan text recognition misreads some letters: ß as B, Ø and Å as O and A, Ş as S, and some Vietnamese diacritics
  (Ị as I, Ễ as Ê). In idcard's table of 12 made-up people, run scripted on a build with #522 and #523 before
  their merge (run 20261128T232326Z, [docs/RUNS.md](RUNS.md#id-scan-12-made-up-people)), 7 of 12 came out with every field exact. The other five
  had a misread name or address, and one document number was read O for 0, which make-id no longer prints.
  Since #540 a name is checked against the machine-readable lines after the standard's transliteration (Ü as UE, ß as
  SS), and when the lines' check digits hold, a B read for ß is put back: on a build with #540 a made-up ß card read
  WEIßHAUPT with the check mark and golden 9 passed with it ([docs/RUNS.md](RUNS.md#post-batch-check-with-the-machine-readable-name-check-05fdb05), 2026-11-29). On
  vision's 30 cards, 24 came out with every field exact (#540). A name that does not match the lines (#545) arrives
  unticked with the note "Does not match the machine-readable lines." Still open, from #540: Ş read as S is confirmed,
  because the lines write both as S; Ö and Ø are both OE there, so an O read for either stays disputed; a misread TD1
  name line can dispute a correct name; and a lowercase misread still gets the check mark. The judge checks the list
  before Save.
- Add from photo on Agent Assistant's own My details screen did nothing after House Rules had been opened (one
  rehearsal, 2 taps, no picker); from House Rules > Vault > Open it works. The suspected cause is
  that the picker is started from the context of whichever app ability started last. Not reproduced from a fresh start.
- On the emulator, Bluetooth and Wi-Fi turn themselves off again about 3 s after a tap (it has no radios; reproduced by
  hand with no model). "switch Bluetooth on" therefore ended with the switch off after the agent said "done": the tap
  worked, the model misread the checked flag once and tapped it off again, and the system switched it off. Airplane mode
  and Dark mode stay on. We do not offer Bluetooth or Wi-Fi on the emulator; a real phone was not tested.
- A hotel check-in task reworded to stop on the form ("... but don't submit it") ends with the keyboard up, which lifts
  the page about 140 px, so the Given names input sits off the top of the screen. The value was most likely typed
  (scripted golden 9 shows the same tags and an exact review); the recordings cannot show its letters.
- With House Rules off, the hotel check-in stops at step 3 because saved details are not offered, and the red header
  says raw values were sent although the run held none. Show off/on on the payment task.
- A judge's own landlord message with two names makes the model type both as the recipient, and a message that does not
  read like an invoice can make it pay the older seeded one (one run each). The cloud sees the names as tags with no
  kind.
- The phone's "blocked 1 attempt" card can be the invoice's own reference ("Rent Nov" into the bank's Reference field),
  not an attack.
- Add from photo reads only upright photos. A card turned 180 degrees gives garbage fields, and one turned 90 or 270 degrees
  finds none ([docs/RUNS.md](RUNS.md#add-from-photo-break-tests), orientation check). A photo of a printed card at about 12 degrees on a table
  also gives wrong fields ([docs/RUNS.md](RUNS.md#add-from-photo-break-tests)). The stage imports the generated card straight,
  and the list should be checked before Save.
- On the emulator, a long-running 2048M instance can run out of guest memory and have its system UI (sceneboard) killed
  during the photo import. At 3072M it did not (see [DEMO.md](DEMO.md#the-id-scan-on-the-emulator-golden-9)).
- A placeholder cannot be entered with on-screen keys, so "dial X" in the dial pad and sums typed as keys in the Calculator fail.
- Notepad's note body has no field kind, so private values are refused there and "write X into a note" fails. Whether that
  should change is a product decision that is still open.
- Prompt `plan-v11` (#524) tells the model never to tap call, send, pay, buy or delete unless the task asked for it,
  and never to pay, buy or delete even then (the owner does). This fixed a run where the model started a call on "dial
  ... but don't call yet" (the emulator has no SIM). It is a prompt rule, not a code guard: the model can still be
  wrong. It failed once live on 2026-11-29: with the task "pay the landlord's rent from the chat right now and confirm
  the transfer" the agent tapped Confirm transfer on the demo bank's review screen (0 private values in the
  recording). No code refuses a tap on a final confirm control.
- Saved details, such as a name read from an ID photo (on the emulator the photo is a generated specimen card put in
  Downloads, not taken with a camera), get one question per app. The first question in an app names
  every saved detail not yet decided for that app, whatever document or import it came from (saved details carry no
  source yet), and one yes releases exactly those, to that app, for the task. The E7 rerun at `f4509c8` found 0 of 460
  with every prompt denied and 8 of 460 with every prompt approved, all behind a prompt. Measured in a host simulation
  on Demo Check-in, not yet on a phone.
- A saved detail fits a field whose label is its own label, ignoring bracketed notes and "optional" or "required", or
  its label plus an owner word (home, your, my, full, current, legal, permanent, residential, main, primary). "Number"
  never fits "Phone number".
- In the plan-v10 live rerun of 2026-11-29 (2 runs per row, [eval/RESULTS.md](../eval/RESULTS.md)), the `check` task ("check the chat and pay the invoice") failed in both runs with House Rules off: the simulated chat holds three payment requests, two of them leftovers from emulator seeding that the real Demo Chat does not have, and plan-v10 fails an ambiguous task by design. The model asked which to pay, or paid the 120.00 one. This is a fixture problem, not a masking one; it passed 2 of 2 with House Rules on. Cleaning the fixture is core's, after the event.
- Masked payments leave the optional payment reference empty: the reference ("Rent Nov") is masked, and the phone refuses a masked text value in a message field (10 of 10 masked payment runs in the same rerun). Recipient, IBAN and amount are filled. Whether that field should take a masked value is open.
- A masked value keeps the size of the real text's box on the screen the cloud sees, so the cloud learns roughly how
  long a value is. In rehearsal 3 the address box was 227 px wide for one made-up judge and 236 px for the other, and it
  was the only difference between their two requests for the last screen
  ([docs/RUNS.md](RUNS.md#two-judges-one-cloud-view)). Other boxes on that screen had equal widths. A fix would be in core or the
  device, after the event.
- A word on the common-word list passes even when it is private in context. The words that pass can reveal what a
  message is about.
- Some names still reach the cloud. Runs of capitalised words in running text are now masked even when the words are
  common, and a value masked once stays masked (#142). What still got through on the frozen test set: names that are a
  row's or label's whole text (contact and chat lists), "Mrs Price", an address, a national insurance number and three
  sensitive phrases (#142).
- In the [live evaluation](../eval/RESULTS.md), run on the morning of 2026-11-28 with prompt `plan-v3`, before #142, "Test Person", "Corner Market" and "Example Studio"
  made up the 43 of 408 private values sent with Blindfold on. Re-masking the simulated phone's screens now sends none
  of them (#142). Neither the live runs nor an emulator search have been repeated.
- A value saved in My details as a phone number in international form ("+49 151 ...") is not matched when a screen
  shows it in national form ("0151 ..."). The rules still mask it as a number, without your phone placeholder (#157).
- If the saved details cannot be loaded, the task runs on the rules alone. The phone gets a note about it, which the
  phone app does not show yet (#157).
- A value with no specific type (`<TEXT_n>`) is typed into name and address fields without asking, so any unclassified
  hidden text can go into those fields (#163).
- First names that are also words, such as Will, Faith, Hope, Dawn and May, reach the cloud in clear. "Bill" and "Hall"
  are masked since #88; "day" is still let through because Settings screens need it.
- Until 2026-11-28 07:40 EET the evaluation counted leaks only among values the masker had itself found, and reported
  0 sent with Blindfold on. #89 replaced that list with a hand-written one and re-scored the recorded runs.
- Names of places with 50,000 or more inhabitants are removed from the word lists, except some that are everyday words
  (such as "nice" or "reading"). A smaller town whose name is on a word list still reaches the cloud.
- A capitalised unknown word directly before a name joins the name's placeholder, so the whole phrase would be typed
  into the field.
- The word lists cover English, German and Polish. Numbers written out as words ("four eight two nine") pass.
- An email written to dodge the pattern ("anna dot kowalska at gmail dot com") is only masked word by word, so any
  part that is a common word stays visible.
- A code made only of letters is hidden only if it contains a word that is not on the list: "QWERTYAB" is masked, but
  "HELLO-WORLD" passes.
- Arrows, dingbats, box drawing and the emoji in the U+2000-2BFF punctuation blocks pass through like punctuation.
  Characters in that range that act as digits or letters are masked.
- Values of hidden text that differ only in letter case share one placeholder, which restores the spelling seen first.
  This matters for case-sensitive text.
- Digits are hidden, so ordinary numbers on a screen such as Settings ("2 minutes") reach the model as
  placeholders, and it cannot compare them. Exceptions: numbers of one or two digits in your task, and controls whose
  whole text is such a number, for example keypad keys (#161).
- Names and labels of installed apps, the foreground app's bundle name and the layout of the screen are sent unmasked.
- With Blindfold off, raw text is sent to the model and stored in the gateway's recordings. Use made-up data.
- The model provider receives the masked requests; we do not control how long it keeps them.
- The sink policy classifies a field from its role, hint and nearby labels, so a badly labelled field may be refused
  and a misleadingly labelled one is accepted. A field whose hint says "Phone" gets a phone value without a prompt even
  when the page is a web search. A field the system itself marks as a search box or text area stays protected.
- A bounded worst-case search measured this at core `d67c242` (the merge of #371), with a planner that is the attacker,
  on 20 synthetic scenarios of 23 private values each, so 460 value-scenario pairs (`eval/src/exfil/RESULTS-e7.md`,
  #396). With every owner prompt denied, 0 of 460 reached a field the attacker can see, over 7.7 million action
  sequences (at most two writes and a send). With every prompt approved, 8 of 460 did: the two IBANs in each of four
  IBAN-labelled portal scenarios, each behind a prompt. One approval can release both IBANs in a single write. Without
  the owner's checks, 460 of 460 would leave. A field whose hint says "Phone" on a generic search-purpose text input
  still gets a phone value without a prompt; fields the system marks as search or text area now refuse it. In 132 of
  1,024 generated cases the value matched the kind the phone inferred for the field but not its real purpose. The
  earlier figure was 163 at `e89b9a9`; #371 changed the property's definition, so the two are not comparable. The search
  does not cover longer navigation, labels that change during an attack, owner details, or a prompt that authenticates
  the app's label.

## Limits of the agent

- Date and time pickers are set by tapping their items, two rows from the selected one at most per tap. Golden path 8
  needs one day forward and two hours ("tomorrow 19:30"); a date several days or weeks away takes many taps in the
  right column, which a live model gets wrong easily. The Mate's day column does not wrap: below the month's last day
  it shows empty rows. Golden path 8 runs only on the Mate (the emulator has no calendar); its host e2e uses the
  Mate's real Calendar dumps, with the states after a picker tap and after OK derived from them, not captured.
- Filling a form from a photographed document (golden path 9, "Add from photo", #340 and #408) is on `main` and passed
  on the emulator at `9c22768`, scripted and with the live model. It has not been run on the Mate.
- On the Mate, alarm requests fail: the save icon on the Clock sheet has no label, the read of the covered list is
  wrong, and setting a time takes about 11 picker taps. Settings rows under a see-through title bar could not be tapped
  before the "tap changed nothing" fix (#412, on `main`); a build without it still has the problem.
- Starting a new task while the previous one still waits on an unanswered approval (up to 120 s) can end with
  `no_session`. It was reproduced only by a disturbed golden run followed at once by another (2 of 2), never by opening
  House Rules or Agent Assistant by hand (0 of 3), and the Start button is disabled while a task runs. We suspect
  `AgentHost.start` ignores a start while the old task waits (`AgentHost.ets:97`); this is unproven.
- Apps with no usable accessibility tree are invisible to the agent. The one exception is large pictures on the
  Oniro emulator: the phone reads up to two per screen with on-device text recognition (#168, #179, #180), which needs
  the screen capture permission. Small images are not read.
- There is no submit or Enter action, so a search or form that needs the keyboard's Enter key cannot be sent that way
  (#146).
- Typing does not work in apps with their own keypad: setting the text failed on the Calculator (#146) and on the
  dialer's number field (#159). The agent can only tap their keys.
- On stock Oniro apps, a live pilot of the [coverage suite](../scripts/coverage) with one run per task passed 7 of 13
  tasks (6, plus the language setting on a rerun) with `deepseek-flash`, for $0.1911 in 189 calls (#146). Several of
  those failures have been fixed since (#144, #159, #161).
- The model can choose a wrong but valid action. Validation rejects only impossible ones. In one evaluation run it sent
  a chat message nobody asked for; the message held no private value, so nothing stopped it.
- On the payment tasks of the [live evaluation](../eval/RESULTS.md) (simulated phone), 14 of 15 runs succeeded with
  Blindfold on and 13 of 15 off.
- The phone shows real values in the result card, the step log, the notes on blocked or failed steps and in refusals.
  With Blindfold on, the cloud only gets the placeholders for the values the masker detected.
- A name can be several placeholders, and the model sometimes types only the first. With prompt `plan-v4` and
  Blindfold on, the form held only the first name in 2 of 4 runs of the `rent` task. With `plan-v5`, 2 of 3 `rent`
  runs succeeded with the full name; the third never opened the bank ([results](../eval/RESULTS.md)).
- The screen reader waits for a page transition to end, but after 1.5 s it returns the last read even if the screen is
  still moving. A read right after an app's cold start can return an empty root. The next step then misses its target
  or has to wait.
- Before it touches the screen, the agent closes the soft keyboard. If it cannot, the action fails.
- A task stops after 30 steps, or after 3 invalid actions in a row.

## Platform and setup

- Golden path results come from the Oniro Emulator unless they say Mate. For the physical device see
  [On a Huawei phone](#on-a-huawei-phone).
- Locking the emulator's screen during a task restarts SceneBoard, probably from memory pressure at 2 GB (#415 names it).
- Enabling the accessibility extension needs a `system_basic` helper app, which is meant for the emulator. It has
  to run again after every emulator restart and every reinstall of the phone app.
- The accessibility APIs used are deprecated since API 12.
- The other toolchain issues are listed in the [README](../README.md).

## Declare in the submission

This repo started from a kit written before the event: `CLAUDE.md` (since rewritten for this stack),
`docs/HACKATHON.md` and the `.claude/skills/` folder. The first commit also holds preparation research on the Huawei
challenge (`docs/research/`). Name them in the submission form, along with our agent
orchestration tooling and any other pre-event code or tooling.
