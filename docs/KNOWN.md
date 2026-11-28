# Known issues and limits

State them plainly. The submission text and the demo script are written from this file.

State on 2026-11-28.

## Not built

Not part of this build, although the [design](idea/BLINDFOLD.md) describes them: screenshots, wireframes, on-device
ML detectors, typed questions about hidden values, and a service or library for other agents. No release with prebuilt
HAPs is published.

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
  55 screens, 10 apps), the rule and word-list masker at the freeze let through 22 of 179 values, 13 of them among the
  26 names made of common words, and hid 81 of 584 harmless words (13.9%).
- The first app a value is typed into is trusted by the kind of field alone. If the model opens some other app with an
  IBAN field before the bank, the IBAN is typed there without asking, and only the bank then asks. The code review
  raised this and it is still open.
- The approval does not say why it asks, for example that the value came from a password field or already went into
  another app.
- A word on the common-word list passes even when it is private in context. The words that pass can reveal what a
  message is about.
- Names of people and shops made only of common words reach the cloud in clear. In the
  [live evaluation](../eval/RESULTS.md) these were "Test Person", "Corner Market" and "Example Studio": 43 of 408
  private values with Blindfold on in the final run. The two shop names are also on the demo bank's home screen on the
  emulator.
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
- Every digit is hidden, so ordinary numbers on a screen such as Settings ("2 minutes") reach the model as
  placeholders, and it cannot compare them.
- Names and labels of installed apps, the foreground app's bundle name and the layout of the screen are sent unmasked.
- With Blindfold off, raw text is sent to the model and stored in the gateway's recordings. Use made-up data.
- The model provider receives the masked requests; we do not control how long it keeps them.
- The sink policy classifies a field from its role, hint and nearby labels. A badly labelled field may be refused,
  and a misleadingly labelled one could be accepted.

## Limits of the agent

- Only the accessibility tree is read. Text inside images and apps with no usable tree are invisible to it.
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

- Tested on the Oniro Emulator only, not on a physical device.
- Enabling the accessibility extension needs a `system_basic` helper app, which is meant for the emulator. It has
  to run again after every emulator restart and every reinstall of the agent app.
- The accessibility APIs used are deprecated since API 12.
- The other toolchain issues are listed in the [README](../README.md).

## Declare in the submission

This repo started from a kit written before the event: `CLAUDE.md` (since rewritten for this stack),
`docs/HACKATHON.md` and the `.claude/skills/` folder. The first commit also holds preparation research on the Huawei
challenge (`docs/research/`). Name them in the submission form, along with our agent
orchestration tooling and any other pre-event code or tooling.
