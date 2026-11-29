# Voice script

Generated from `storyboard.json` by `node build.mjs --script`; edit the storyboard, not this file. 90 s planned,
at about 150 words a minute. The words also appear on screen as captions, so read them as written.

| Time | File | s | Line |
|---|---|---|---|
| 0:00-0:05 | `voice/intro.m4a` | 5 | If an AI agent uses your phone, what should it get to see? |
| 0:05-0:12 | `voice/problem.m4a` | 7 | Without protection, the cloud gets your screen as it is: names, phone numbers, bank details. |
| 0:12-0:23 | `voice/explainer.m4a` | 11 | House Rules sits on the phone, under the agent. Private text leaves as tags, real values stay in a vault, and a value goes back only into a field of its kind. |
| 0:23-0:34 | `voice/plumber.m4a` | 11 | On a Huawei Mate 80, the agent saves a plumber from the chat. The phone types the real name and number into Contacts. The cloud saw tags. |
| 0:34-0:40 | `voice/vault.m4a` | 6 | A notification counts what was hidden. The vault shows each value next to its tag. |
| 0:40-0:53 | `voice/attack.m4a` | 13 | A planted message asks for an IBAN in a search box. House Rules refuses. It only asks me before an IBAN, a card number, a password or a saved detail first goes into an app. |
| 0:53-0:58 | `voice/judge.m4a` | 5 | A judge types made-up details; a specimen card with them lands on the emulator. |
| 0:58-1:09 | `voice/photo.m4a` | 11 | The card is read on this phone, line by line; the photo is never sent. The agent checks me in, and the cloud sees only tags. Surname search: no matches. |
| 1:09-1:17 | `voice/results.m4a` | 8 | On a simulated phone, 43 of 408 private values reached the cloud with House Rules on, and 379 with it off. |
| 1:17-1:26 | `voice/limit.m4a` | 9 | Limits: only our demo agent runs on it so far, and on the retail Mate it runs inside a test runner started from a laptop. |
| 1:26-1:30 | `voice/close.m4a` | 4 | House Rules: the protection layer under the agent. |

## How to record

- One file per line, named as in the table, into `video/voice/` (`.m4a`, `.wav` or `.mp3`). One take per file; if
  you do a line twice, keep only the better file.
- A quiet room with soft things around (a bedroom, not a kitchen). The phone's voice recorder is fine: hold it a hand
  away from your mouth, a bit to the side, the same way for every line.
- Pauses before and after the line do not matter: the build cuts the silence at both ends. Speak at a normal pace. If
  a line runs longer than its seconds, the beat grows, and the video must stay at 90 s or less
  (`./render.sh --final` checks).
- To redo one line, record that file again and overwrite it, then run `./render.sh --final`. Nothing else changes.

The `--pitch` cut (about 60 s, for the pitch) uses only these files: `intro`, `problem`, `explainer`, `judge`, `photo`, `results`, `limit`, `close`.

## Lines for a different cut

If a feature or a take is missing at the 05:00 freeze, the render flag in [SHOTLIST.md](SHOTLIST.md) switches the
beat and its line. Record these too if the flag might be used:

- `problem` when problem=id: "Without protection, the cloud gets your ID as it is: name, number, address, birth date."
- `plumber` when mate=false: "On the Oniro emulator, the agent saves a plumber from the chat. The phone types the real name and number into Contacts. The cloud saw tags."
- `vault` when shade=false: "Details you save, like your IBAN or address, are stored encrypted on the phone and are always masked."
- `attack` when ask=false: "A planted message asks for an IBAN in a search box. House Rules refuses, and an IBAN, card number, password or saved detail goes into an app only after I say yes."
- `judge` when photo=vault: "A judge types made-up details; a specimen card with them lands on the emulator."
- `judge` when photo=plainscan: "A judge types made-up details; a specimen card with them lands on the emulator."
- `photo` when photo=invoice: "Photos too. The phone reads an invoice itself, and the cloud gets its text as placeholders. The payment stops before I confirm."
- `photo` when photo=plainscan: "The card is read on this phone; the photo is never sent. The agent checks me in, and the cloud sees only tags. Surname search: no matches."
