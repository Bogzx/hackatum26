# Known issues and limits

State them plainly. The submission text and the demo script are written from this file.

State on 2026-11-28.

## Not built

Not part of this build, although the [design](idea/BLINDFOLD.md) describes them: wireframes sent from the phone,
typed questions about hidden values, and a service or library for other agents. No release with prebuilt HAPs is
published.

Partly built:

- **On-device model.** The phone is wired to run a MindSpore Lite detector on words the rules let through, and it can
  only add masking (#151, #170). No trained model exists yet. The random placeholder marked 0 of 552 candidates on 18
  screens as personal and left the frozen test set's result unchanged, so today it changes nothing. It costs about 9.6
  ms per candidate on the emulator, up to about 445 ms for a screen with 48 (#170). A build without the model file
  masks with the rules alone.

## On a Huawei phone

On retail HarmonyOS 7 (Huawei Mate 80, API 26) a third-party app gets no accessibility extension, so the way House
Rules reads and operates the screen on the Oniro emulator does not work there.

- Installing the agent with the accessibility permission in a debug profile fails (error 9568289). AppGallery Connect
  refuses to grant it: "check aclPermissionList failed, exist permission not in support scope". The same happens for
  the two permissions the setup helper needs.
- The phone's Settings offer no way to turn on a third-party accessibility service, and Huawei's API reference says of
  the calls our extension uses that the capabilities are "no longer available in the system".
- On 2026-11-28 the Huawei mentors confirmed that nothing can be done about this at the event.

On the Mate the route is a UiTest runner instead: the agent loop runs inside the agent's test package, started from a
laptop with `scripts/phone-runner.sh` (`aa test`), and masking still happens on the phone. It differs from the
extension in these ways:

- Screens are flat: no containers, no clickable rows and no clickable, scrollable or checkable flags.
- Switches and sliders are not read. In live runs through the runner on the emulator, the Wi-Fi and brightness tasks
  failed for that reason.
- Images are not seen, so text in photos is not read on the Mate.
- Status bar texts, such as the clock and battery level, are read with the screen.
- Reads are slow. In a probe on the Mate one read took 1.2 to 1.6 s on the demo chat and bank form, 2.0 s on the
  Settings home and 3.8 s on the new contact form.

So far the signed apps install on the Mate, and UiTest probes there clicked and typed in the demo chat. On the
emulator, golden paths 1, 3 and 7 passed through the runner with scripted plans. A full agent run on the Mate has not
been reported yet.
<!-- TODO: results of the Mate run -->

We found no API for a third-party quick-settings tile on either HarmonyOS 7 or the Oniro emulator, so the Blindfold
switch is only in the app.

## Open problems

A cross-model code review on 2026-11-28 found 13 issues. Twelve are fixed on `main` (pull requests #53, #54, #56, #57,
#65 and #69), among them private values written to the system log and an approval that opened behind the app in front.
The thirteenth, values typed into the wrong app, is narrowed by #54 and described under the privacy limits below.

- When a task ends, the phone stays in the app where it ended. The result is on the agent app's screen, which you have
  to open.
- For an approval or a question, the agent app brings itself to the front and afterwards reopens the app that was in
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

- The agent app takes a task, Blindfold off, a gateway address or debug commands from launch parameters only when the
  system's caller uid is root (0) or the shell (2000) (#120). Any process running as root or shell can still do this;
  on a device that means someone with `hdc` access.
- On a [frozen test set](../eval/testset/README.md) of synthetic private values on real Oniro screens (308 text nodes,
  55 screens, 10 apps), the rule and word-list masker let through 22 of 179 values at the freeze (#123). On `main` at
  `ea66cca` it lets through 12 of 179, 7 of them among the 26 names made of common words, and hides 64 of 584 harmless
  words (11.0%; `npm run testset:score`). On realdev, a hand-labelled development set of real screens, it lets through
  4 of 76 and hides 84 of 571 (14.7%; `npm run realdev:score`).
- The first app a value is typed into is trusted by the kind of field alone. If the model opens some other app with an
  IBAN field before the bank, the IBAN is typed there without asking, and only the bank then asks. The code review
  raised this and it is still open.
- The approval does not say why it asks, for example that the value came from a password field or already went into
  another app.
- A word on the common-word list passes even when it is private in context. The words that pass can reveal what a
  message is about.
- Some names still reach the cloud. Runs of capitalised words in running text are now masked even when the words are
  common, and a value masked once stays masked (#142). What still got through on the frozen test set: names that are a
  row's or label's whole text (contact and chat lists), "Mrs Price", an address, a national insurance number and three
  sensitive phrases (#142).
- In the [live evaluation](../eval/RESULTS.md), run before #142, "Test Person", "Corner Market" and "Example Studio"
  made up the 43 of 408 private values sent with Blindfold on. Re-masking the simulated phone's screens now sends none
  of them (#142). Neither the live runs nor an emulator search have been repeated.
- A value saved in My details as a phone number in international form ("+49 151 ...") is not matched when a screen
  shows it in national form ("0151 ..."). The rules still mask it as a number, without your phone placeholder (#157).
- If the saved details cannot be loaded, the task runs on the rules alone. The phone gets a note about it, which the
  agent app does not show yet (#157).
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
- The sink policy classifies a field from its role, hint and nearby labels. A badly labelled field may be refused,
  and a misleadingly labelled one could be accepted.

## Limits of the agent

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
  <!-- TODO: numbers of the second coverage pass -->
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

- Golden path results come from the Oniro Emulator. For the physical device see
  [On a Huawei phone](#on-a-huawei-phone).
- Enabling the accessibility extension needs a `system_basic` helper app, which is meant for the emulator. It has
  to run again after every emulator restart and every reinstall of the agent app.
- The accessibility APIs used are deprecated since API 12.
- The other toolchain issues are listed in the [README](../README.md).

## Declare in the submission

This repo started from a kit written before the event: `CLAUDE.md` (since rewritten for this stack),
`docs/HACKATHON.md` and the `.claude/skills/` folder. The first commit also holds preparation research on the Huawei
challenge (`docs/research/`). Name them in the submission form, along with our agent
orchestration tooling and any other pre-event code or tooling.
