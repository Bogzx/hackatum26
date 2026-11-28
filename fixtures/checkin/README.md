# Demo Check-in (fixture app, synthetic data)

Bundle `org.blindfold.fixture.checkin`. A made-up hotel booking (Hotel Alpenblick, booking DEMO-7Q4K) with an online
check-in form: given names, surname, date of birth, nationality, document number and home address, each checked, a
review screen and a done screen. Nothing is sent. Golden path 9 uses it: the owner adds the fields of the specimen
ID card to House Rules from a photo, then asks the agent to check in at the hotel with their ID details; the cloud
sees only placeholders and the phone types the real values, stopping on the review screen.

`specimens/` holds the two synthetic documents for "Add from photo", drawn by `tools/make-specimens.mjs` (needs
ImageMagick 7 and the Noto Sans fonts): `specimen-id.png`, an identity card of the made-up state Utopia (ICAO
specimen code UTO, a machine-readable zone with real check digits), and `specimen-insurance.png`, a health insurance
card. Both are printed SPECIMEN; the person, numbers and address are made up.

```bash
cd fixtures/checkin
oniro-app sign      # writes local signing config into build-profile.json5; do not commit it
oniro-app build && oniro-app app install && oniro-app app launch
oniro-app test      # on-device tests of the form checks; needs a running emulator
```

The app keeps the current screen while it runs. Force-stop it to start again from the booking:
`hdc shell aa force-stop org.blindfold.fixture.checkin`.

Element ids: `checkin_title`, `booking_hotel`, `booking_nights`, `booking_room`, `booking_reference`, `start_button`,
`form_title`, `form_back`, `field_first`, `field_surname`, `field_birth`, `field_nationality`, `field_document`,
`field_address`, `error_first`, `error_surname`, `error_birth`, `error_nationality`, `error_document`,
`error_address`, `review_button`, `review_title`, `review_back`, `review_name`, `review_birth`,
`review_nationality`, `review_document`, `review_address`, `review_booking`, `review_notice`, `confirm_button`,
`done_title`, `done_summary`, `done_button`.
