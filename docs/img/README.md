# Screenshots

Taken on 2026-11-28 on an Oniro emulator from commit b86eb29, with synthetic demo data and the scripted planner (no model).

- `phone-task.png`: a task typed in the agent app, Blindfold on.
- `phone-steps.png`: the step log during a run, with the apps and fields by name and private values as placeholders.
- `phone-approval.png`: the agent asks before typing the IBAN into a search field. The phone shows the value, the cloud sees `<IBAN_1>`.
- `phone-refusal.png`: after Block, the log shows the refusal for the message that asked to paste the IBAN into the search box.
- `phone-result.png`: the result card after the payment task, seen in the agent app.
- `phone-bank-review.png`: the bank's review screen with the real values typed in, left for the owner to confirm.
- `phone-blindfold-off.png`: the same task with Blindfold off, under the red header.
- `panel-step.png`: one step in the panel, drawn from what the cloud received: placeholders in the bank's form.
- `panel-search-zero.png`: searching the panel for the IBAN after two runs with Blindfold on finds nothing.
- `panel-blindfold-off.png`: the same search after a run with Blindfold off finds the raw IBAN, marked red.
