# Voice script

Generated from `storyboard.json` by `node build.mjs --script`; edit the storyboard, not this file. 83 seconds
planned. Record one file per beat as `voice/<beat>.wav` (or .m4a, .mp3), with no silence at the start. The intro is
the camera clip `footage/intro.mp4` with its own sound. A beat grows if its take is longer than planned.

| Time | Beat | s | Voice line | Caption | Footage |
|---|---|---|---|---|---|
| 0:00-0:05 | intro | 5 | Hi, I'm Bogdan. Would you let an AI agent use your phone? | Would you let an AI agent use your phone? | `intro` |
| 0:05-0:13 | problem | 8 | To do that, it has to read your screen. With a cloud model, your names, numbers and bank details go to the cloud. | A phone agent reads your screen | `problem-phone`, `problem-panel` |
| 0:13-0:23 | product | 10 | We built House Rules. It runs on the phone and swaps the private text it detects for placeholders. Our Agent Assistant is one client of it. | Detected private text becomes placeholders | `product-phone`, `product-panel` |
| 0:23-0:38 | plumber | 15 | On a Huawei Mate 80, I ask it to save the plumber my neighbour recommended in the chat. The phone types the real name and number into Contacts. The cloud gets placeholders. | "Save the plumber from the chat as a contact" | `plumber-phone`, `plumber-panel` |
| 0:38-0:50 | attack | 12 | Now a message tries to get the landlord's IBAN into a search box. A script plays a model that obeys. The phone asks me, I block it, and nothing is typed. | An injected message, stopped on the phone | `attack-phone`, `attack-panel` |
| 0:50-1:01 | photo | 11 | Photos work too. The phone reads a specimen ID, keeps the fields in an encrypted vault, and the agent fills a hotel check-in with them. | A photo becomes fields in an on-device vault | `photo-phone`, `photo-panel` |
| 1:01-1:08 | judge | 7 | Try it with your own made-up data, then search everything the cloud received. | Your data, your search | `judge-phone`, `judge-panel` |
| 1:08-1:18 | limit | 10 | One limit. Retail Huawei phones give us no accessibility service, so on the Mate the agent runs through a test runner started from a laptop. | The Huawei limit | text card |
| 1:18-1:23 | close | 5 | House Rules. The private text it detects stays on the phone. | House Rules | text card |

## Other versions of two lines

Use these if the recording or the feature is not there at the freeze.

- `plumber` with mate=false: "On the Oniro emulator, I ask it to save the plumber my neighbour recommended in the chat. The phone types the real name and number into Contacts. The cloud gets placeholders."
- `photo` with photo=invoice: "An invoice can arrive as a photo. The phone reads the text itself, and the agent fills the payment from it, stopping before I confirm."
