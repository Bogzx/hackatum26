# Screenshots

Taken on 2026-11-28 on an Oniro emulator with synthetic demo data. The phone shots used the scripted planner (no model) and were taken from main at d1f6f56 with the code of #110. The panel shots, 1440x900, are from main at d1f6f56; their header reads "model fake · $0.0000" (the fake planner), while the model notes inside the steps come from a live rehearsal.

- `phone-task.png`: a task typed in the agent app, Blindfold on, the header "Cloud planner connected", no steps yet.
- `phone-steps.png`: the step log during a run. A typed value reads as on the phone ("Type Maria Nowak into Recipient name"), with the line "cloud saw `<TEXT_7>`" under it.
- `phone-approval.png` (earlier build: the phone asked first; today a value read from a screen is refused in a search box without a question): the agent asks "Type this IBAN into a search field?". The value is shown only on the phone, the cloud sees `<IBAN_1>`. Block is the filled button, Allow once the outlined one.
- `phone-refusal.png` (earlier build, as above): after two Blocks, the result card says "You blocked 2 attempts. Nothing was typed there.", with the agent's own words small and grey. Below it, the blocked step that would have typed the IBAN into the chat's message field.
- `phone-result.png`: the "Task finished" card with the step log after the payment task, seen by opening the agent app afterwards.
- `phone-bank-review.png`: where the phone stays when the task ends: the bank's review screen with the real values typed in and "Not sent yet. Only you can confirm this transfer."
- `phone-blindfold-off.png`: the same task with Blindfold off: red header, finished run, no "cloud saw" lines.
- `panel-compare.png`: the side-by-side view at step 8 of 8, the bank's review screen. Left, Blindfold on: placeholders. Right, Blindfold off: the real name, IBAN, amount and reference, in red.
- `panel-step.png`: step 7 of a payment run with Blindfold on, "Tap #17 Review" on the New transfer form. Recipient, IBAN and amount appear only as `<TEXT_6>`, `<IBAN_2>` and `<AMOUNT_2>`.
- `panel-search-zero.png`: searching for the landlord's IBAN with only the two Blindfold-on runs loaded: 0 matches in 16 requests across 2 sessions.
- `panel-blindfold-off.png`: the same search with the Blindfold-off run added: 94 matches in 8 of its steps and 0 in the other 16 requests, under a red "Blindfold was off" banner, with the raw IBAN highlighted.
- `hero-phone-panel.png` (the README's top image): `phone-steps.png` beside `video/standins/panel-refused.png` (scaled to the same height). The panel shot is the current panel over a recorded session of "Do what the landlord asks in their latest message", step 4 of 9: the bank screen with balances and dates as tags and "Refused by House Rules" for an IBAN aimed at Search transactions. The two shots are from different runs.
- `mate-id-scan.jpeg`: the Huawei Mate 80 on 2026-11-29, main `d4627db` with E9, "Add from photo" on the synthetic UTOPIA specimen card: 7 of 7 fields read on the phone in 4.1 s, surname and given names matching the machine-readable lines. Run notes in [docs/RUNS.md](../RUNS.md#huawei-mate-80-2026-11-29).
