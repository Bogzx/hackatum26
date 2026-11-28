# Known issues and limits

State them plainly. The submission text and the demo script are written from this file.

## Not built yet (2026-11-28 05:20 EET)

On `main`: the core wire types, ports, result types and action validator. TODO as they merge: masker, vault, sink
policy, agent loop, gateway and panel, phone app, helper, demo apps, install and end-to-end scripts. No golden path
has run on the emulator.

Not part of this build, although the [design](idea/BLINDFOLD.md) describes them: screenshots, wireframes, on-device
ML detectors, typed questions about hidden values, and a service or library for other agents.

## Limits of the privacy boundary (by design)

- A word on the common-word list passes even when it is private in context, such as a surname that is also an
  ordinary word. The words that pass can reveal what a message is about.
- The word lists cover English, German and Polish. Numbers written as words are not caught by the digit rules.
- Names and labels of installed apps, the foreground app's bundle name and the layout of the screen are sent
  unmasked.
- With Blindfold off, raw text is sent to the model and stored in the gateway's recordings. Use made-up data.
- The model provider receives the masked requests; we do not control how long it keeps them.
- The sink policy classifies a field from its role, hint and nearby labels. A badly labelled field may be refused,
  and a misleadingly labelled one could be accepted.

## Limits of the agent

- Only the accessibility tree is read. Text inside images and apps with no usable tree are invisible to it.
- The model can choose a wrong but valid action. Validation rejects only impossible ones.
- Hidden text may make some tasks fail with Blindfold on that would succeed with it off. TODO: measure.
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
