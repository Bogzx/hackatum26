# Known issues and limits

State them plainly. The submission text and the demo script are written from this file.

State on 2026-11-28 07:00 EET.

## Not built

Not part of this build, although the [design](idea/BLINDFOLD.md) describes them: screenshots, wireframes, on-device
ML detectors, typed questions about hidden values, and a service or library for other agents.

## Open problems

A cross-model code review on 2026-11-28 found 13 issues. Seven are fixed on `main`: three ways values slipped
through the masker (digits next to a detected value and URLs with an email in them, non-ASCII numerals, URLs that
differed only in letter case sharing one placeholder) in PR #53; a search box treated as a typed field because of its
hint, and a password typed into a name field without asking, in PR #54; a timed-out screen read replacing the screen an
action ran on, in PR #56; and a failed app listing treated as an empty list, in PR #57. PR #54 only narrows an eighth,
values typed into the wrong app (below). These are still open:

- **The phone writes private values to its system log.** The extension logs every event it sends to the agent app as
  public text. An approval request carries the real value, so the value is in the log even if you deny it. The debug
  `observe` command logs the raw screen. Anyone who can read the log over `hdc` can read them.
- The agent app's main ability is exported and takes a task, the Blindfold switch, the gateway address and debug
  commands from the launch parameters without checking the caller. We have not tested whether another app can use this.
- An approval or a question appears in the agent app while another app is in front, and the extension does not switch
  apps for you. If you open the agent app to answer, it does not return to the other app, so the approved typing fails
  and the next screen read finds the agent's own window. The task then ends as failed.
- A screen with a node whose position cannot be read is rejected by the gateway, which ends the task.
- A model reply without token counts is booked as free, so the spend cap can undercount. A provider reply that is just
  `null` crashes that request and leaves its reserved budget held until the gateway restarts.
- Golden path 3 (the injected message) has not passed on the emulator. It passes in the host tests.

## Limits of the privacy boundary

- The first app a value is typed into is trusted by the kind of field alone. If the model opens some other app with an
  IBAN field before the bank, the IBAN is typed there without asking, and only the bank then asks.
- The approval does not say why it asks, for example that the value came from a password field or already went into
  another app.
- A word on the common-word list passes even when it is private in context. The words that pass can reveal what a
  message is about.
- First names that are also words, such as Will, Faith, Hope, Dawn and May, reach the cloud in clear. So do city names
  on the list, such as München, Warszawa and Berlin: in an address the city is visible, while the street name, house
  number and postcode are hidden.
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
- The result summary and step notes on the phone can show placeholders instead of values.
- A screen read during an animation can mix two pages, and a read right after an app's cold start can return an empty
  root. The next step then misses its target or has to wait.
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
