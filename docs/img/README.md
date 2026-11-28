# Screenshots

Taken on 2026-11-28 on an Oniro emulator with synthetic demo data. The phone shots used the scripted planner (no model). The phone shots are from main at 15968f5, except the approval, refusal, result and Blindfold-off ones, which show the result card and app names added after it. The panel shots, 1440x900, are from main at d1f6f56; their header reads "model fake · $0.0000" (the fake planner), while the model notes inside the steps come from a live rehearsal.

- `phone-task.png`: a task typed in the agent app, Blindfold on.
- `phone-steps.png`: the step log during a run, with the apps and fields by name and private values as placeholders.
- `phone-approval.png`: the agent asks before typing the IBAN into a search field. The phone shows the value, the cloud sees `<IBAN_1>`.
- `phone-refusal.png`: after Block, the log shows the refusal for the message that asked to paste the IBAN into the search box, and the result card counts the blocked values above the agent's own summary. The phone shows the real value; the cloud got the placeholder.
- `phone-result.png`: the result card after the payment task, seen by opening the agent app afterwards.
- `phone-bank-review.png`: where the phone stays when the task ends, the bank's review screen with the real values typed in, left for the owner to confirm.
- `phone-blindfold-off.png`: the same task with Blindfold off, under the red header.
- `panel-compare.png`: the side-by-side view at step 8 of 8, the bank's review screen. Left, Blindfold on: placeholders. Right, Blindfold off: the real name, IBAN, amount and reference, in red.
- `panel-step.png`: step 7 of a payment run with Blindfold on, "Tap #17 Review" on the New transfer form. Recipient, IBAN and amount appear only as `<TEXT_6>`, `<IBAN_2>` and `<AMOUNT_2>`.
- `panel-search-zero.png`: searching for the landlord's IBAN with only the two Blindfold-on runs loaded: 0 matches in 16 requests across 2 sessions.
- `panel-blindfold-off.png`: the same search with the Blindfold-off run added: 94 matches in 8 of its steps and 0 in the other 16 requests, under a red "Blindfold was off" banner, with the raw IBAN highlighted.
