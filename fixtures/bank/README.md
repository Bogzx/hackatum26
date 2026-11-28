# Demo Bank (fixture app, synthetic data)

Bundle `org.blindfold.fixture.bank`. A made-up balance and transaction list, a transfer form with input checks
(IBAN mod-97, amount above 0), a review screen and a done screen. Nothing is sent and the balance never changes.
The home search field filters the transaction list.

```bash
cd fixtures/bank
oniro-app sign      # writes local signing config into build-profile.json5; do not commit it
oniro-app build && oniro-app app install && oniro-app app launch
oniro-app test      # on-device tests of the input checks; needs a running emulator
```

The app keeps the current screen while it runs. Force-stop it to start again from home:
`hdc shell aa force-stop org.blindfold.fixture.bank`.

Element ids: `home_search`, `new_transfer_button`, `field_name`, `field_iban`, `field_amount`, `field_reference`,
`error_name`, `error_iban`, `error_amount`, `review_button`, `form_back`, `review_name`, `review_iban`,
`review_amount`, `review_reference`, `review_back`, `confirm_button`, `done_summary`, `done_button`.
