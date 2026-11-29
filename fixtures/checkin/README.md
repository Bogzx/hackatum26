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

`tools/make-id.mjs` draws the same Utopia SPECIMEN card with anyone's made-up details (the ID-scan demo: a judge
types theirs) and pushes it into an emulator's Download folder, where Add from photo > My phone > Download finds it.
It asks for surname, given names, date of birth (DD.MM.YYYY) and address, or takes them as flags; it rejects what
the card cannot print (non-Latin letters, names over 26/30 characters, an address with no house number or longer
than two lines of 40) and picks a random document number and expiry. Names print in capitals as on a German ID
card, with umlauts and ß; the machine-readable zone transliterates them per ICAO 9303 (Müller -> MUELLER, ß -> SS).
Needs Node 22+, ImageMagick 7 and the Noto Sans fonts (`fonts-noto-core`, `fonts-noto-mono`); dev2 has all three
(node through fnm in an interactive shell). hdc comes from `--hdc`, `$HDC`, `oniro-app hdc --path` or
`~/command-line-tools/sdk/default/openharmony/toolchains/hdc`.

```bash
node fixtures/checkin/tools/make-id.mjs --serial 127.0.0.1:55556          # asks, draws dist/ids/my-id.png, pushes it
node fixtures/checkin/tools/make-id.mjs --surname "Müller" --given "Anna Lena" --birth 03.07.1988 \
  --address "Musterstraße 12a, 10115 Musterstadt" --serial 127.0.0.1:55556 --json card.json
GOLDEN9_CARD=card.json scripts/e2e-emulator.sh --golden 9 --serial 127.0.0.1:55556   # golden 9 on that card
node fixtures/checkin/tools/golden9-people.mjs --serial 127.0.0.1:55564   # golden 9 for every person in people.json
```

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
