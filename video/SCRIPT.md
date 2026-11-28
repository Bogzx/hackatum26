# Voice script

Generated from `storyboard.json` by `node build.mjs --script`; edit the storyboard, not this file. 90 seconds
planned. Record one file per beat as `voice/<beat>.wav` (or .m4a, .mp3), with no silence at the start. The intro is
the camera clip `footage/intro.mp4` with its own sound. A beat grows if its take is longer than planned.

| Time | Beat | s | Voice line | Caption | Footage |
|---|---|---|---|---|---|
| 0:00-0:05 | intro | 5 | Hi, I'm Bogdan. If an agent uses your phone, what should it see? | What should an AI agent get to see? | `intro` |
| 0:05-0:12 | problem | 7 | Without protection, the cloud gets your screen as it is: names, phone numbers, bank details. | Without protection, the cloud gets your screen | `problem-phone`, `problem-panel` |
| 0:12-0:22 | product | 10 | House Rules is a protection layer on the phone, under the agent. It strips the personal data it detects and sends placeholders. | House Rules strips personal data on the phone | `product-phone`, `product-panel` |
| 0:22-0:36 | plumber | 14 | On a Huawei Mate 80, the demo agent saves a plumber from the chat. The phone keeps the real name and number and types them into Contacts. The cloud saw placeholders. | The phone kept the values. The cloud saw placeholders. | `plumber-phone`, `plumber-panel` |
| 0:36-0:44 | vault | 8 | A notification counts what was hidden. The vault shows each value typed back, next to the placeholder the cloud saw. | You can check what it kept | `vault-phone`, `vault-panel` |
| 0:44-0:58 | attack | 14 | A planted message tries to get an IBAN into a search box. A scripted model obeys, and House Rules stops it. It only asks me before an IBAN, card or password first goes into a new app. | A planted message, stopped on the phone | `attack-phone`, `attack-panel` |
| 0:58-1:04 | judge | 6 | A judge types made-up details. A specimen card with them lands on the emulator. | A judge's made-up details become a card | `judge-laptop`, `judge-phone` |
| 1:04-1:15 | photo | 11 | The phone reads the card itself, one box per line. The agent checks me in, and the cloud sees only tags. Search the request for the surname: no matches. | The card is read on the phone. The cloud sees tags. | `photo-phone`, `photo-panel` |
| 1:15-1:26 | limit | 11 | Limits. So far only our demo agent runs on it. Retail Huawei phones give us no accessibility service, so on the Mate we use a test runner from a laptop. | Limits | text card |
| 1:26-1:30 | close | 4 | House Rules: the protection layer under the agent. | House Rules | text card |

## Other versions of two lines

Use these if the recording or the feature is not there at the freeze.

- `plumber` with mate=false: "On the Oniro emulator, the demo agent saves a plumber from the chat. The phone keeps the real name and number and types them into Contacts. The cloud saw placeholders."
- `vault` with shade=false: "Details you save, like your IBAN or address, are stored encrypted on the phone and are always masked."
- `attack` with ask=false: "A planted message tries to get an IBAN into a search box. A scripted model obeys, and House Rules stops it. An IBAN or card goes into a new app only after I say yes."
- `judge` with photo=vault: "A judge types made-up details. A specimen card with them lands on the emulator."
- `photo` with photo=invoice: "Photos too. The phone reads an invoice itself, and the cloud gets its text as placeholders. The payment stops before I confirm."
