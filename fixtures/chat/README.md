# Demo Chat (fixture app, synthetic data)

Bundle `org.blindfold.fixture.chat`. Three made-up contacts (Landlord, Jonas Weber, Priya Nair). The seeded
Landlord thread asks for a rent transfer to a made-up recipient and an example IBAN; the seeded Jonas Weber thread
asks for groceries from Demo Shop delivered to his made-up address and phone number. Messages are kept across
restarts in the app's preferences; uninstalling the app restores the seed.

```bash
cd fixtures/chat
oniro-app sign      # writes local signing config into build-profile.json5; do not commit it
oniro-app build && oniro-app app install && oniro-app app launch
oniro-app test      # on-device tests of the demo IBAN generator; needs a running emulator
```

To add an incoming Landlord message:

- on screen: open the thread, tap **DEMO**, type the text, tap **Add incoming message**. **DEMO: valid random IBAN**
  appends a made-up German IBAN with correct check digits, so an invented message passes Demo Bank's IBAN check
- from the host (adds one message per call):
  `hdc shell "aa start -b org.blindfold.fixture.chat -a EntryAbility --ps seed 'your text'"`

The invoice photo (for the text-in-images path): **DEMO: send the invoice photo** in any thread, or
`hdc shell "aa start -b org.blindfold.fixture.chat -a EntryAbility --ps photo invoice"` (from the Landlord). It is a
synthetic, labelled invoice (Lukas Brandt, DE14 3704 0044 7110 6658 03, 920.00 EUR, an example IBAN with valid check
digits), shown 300x380 px. `tools/make-invoice.sh` draws it into `entry/src/main/resources/base/media/invoice_demo.png`.

Element ids: `conversation_landlord`, `conversation_jonas`, `conversation_priya`, `back_button`, `thread_title`,
`message_list`, `message_<index>`, `composer_input`, `send_button`, `demo_toggle`, `demo_input`, `demo_iban`, `demo_add`, `demo_photo`,
`photo_<index>`.
