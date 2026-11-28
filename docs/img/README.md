# Screenshots

Taken on 2026-11-28 on an Oniro emulator with synthetic demo data and the scripted planner (no model): from main at 15968f5, except the approval, refusal, result and Blindfold-off phone shots, which show the result card and app names added after it.

- `phone-task.png`: a task typed in the agent app, Blindfold on.
- `phone-steps.png`: the step log during a run, with the apps and fields by name and private values as placeholders.
- `phone-approval.png`: the agent asks before typing the IBAN into a search field. The phone shows the value, the cloud sees `<IBAN_1>`.
- `phone-refusal.png`: after Block, the log shows the refusal for the message that asked to paste the IBAN into the search box, and the result card counts the blocked values above the agent's own summary. The phone shows the real value; the cloud got the placeholder.
- `phone-result.png`: the result card after the payment task, seen by opening the agent app afterwards.
- `phone-bank-review.png`: where the phone stays when the task ends, the bank's review screen with the real values typed in, left for the owner to confirm.
- `phone-blindfold-off.png`: the same task with Blindfold off, under the red header.
- `panel-step.png`: one step in the panel, drawn from what the cloud received: placeholders in the bank's form.
- `panel-search-zero.png`: searching the panel for the IBAN after two runs with Blindfold on finds nothing.
- `panel-blindfold-off.png`: the same search after a run with Blindfold off finds the raw IBAN, marked red.
