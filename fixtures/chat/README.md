# Demo Chat (fixture app, synthetic data)

Bundle `org.blindfold.fixture.chat`. Three made-up contacts (Landlord, Jonas Weber, Priya Nair). The seeded
Landlord thread asks for a rent transfer to a made-up recipient and an example IBAN; the seeded Jonas Weber thread
asks for groceries from Demo Shop delivered to his made-up address and phone number. Messages are kept across
restarts in the app's preferences; uninstalling the app restores the seed.

```bash
cd fixtures/chat
oniro-app sign      # writes local signing config into build-profile.json5; do not commit it
oniro-app build && oniro-app app install && oniro-app app launch
```

To add an incoming Landlord message:

- on screen: open the thread, tap **DEMO**, type the text, tap **Add incoming message**
- from the host (adds one message per call):
  `hdc shell "aa start -b org.blindfold.fixture.chat -a EntryAbility --ps seed 'your text'"`

Element ids: `conversation_landlord`, `conversation_jonas`, `conversation_priya`, `back_button`, `thread_title`,
`message_list`, `message_<index>`, `composer_input`, `send_button`, `demo_toggle`, `demo_input`, `demo_add`.
