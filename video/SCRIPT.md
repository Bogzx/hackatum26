# Voice script

Generated from `storyboard.json` by `node build.mjs --script`; edit the storyboard, not this file. 115 s planned,
at about 150 words a minute. The words also appear on screen as captions, so read them as written.

| Time | File | s | Line |
|---|---|---|---|
| 0:00-0:07 | `voice/intro.m4a` | 7 | People let AI agents use their phones for them. The agent reads the screen, so it reads your private data too. |
| 0:07-0:16 | `voice/before.m4a` | 9 | A payment task with no protection. The cloud gets the screen as it is: the landlord's name, the IBAN, the amount. |
| 0:16-0:26 | `voice/after.m4a` | 10 | The same task with House Rules on. The bank form gets the real name, IBAN and amount; the cloud saw tags. It asked me once, before the IBAN. |
| 0:26-0:42 | `voice/competition.m4a` | 16 | Others take four routes. Trust the cloud, like Apple and Google: their cloud still reads it. Allow only some agents: those still see everything. Stop and ask you: then you do the work. Find and hide, like Presidio: what it misses leaks. |
| 0:42-1:00 | `voice/answer.m4a` | 18 | House Rules turns each one around. Everything starts hidden on the phone. The agent still gets the layout and safe words. The phone decides which field each real value may go into. And it asks you once, only before an IBAN, a card, a password or a saved detail first goes into an app. |
| 1:00-1:08 | `voice/judge.m4a` | 8 | The demo: a hotel check-in from an ID card. A judge types made-up details; a specimen card with them lands on the emulator. |
| 1:08-1:20 | `voice/photo.m4a` | 12 | The card is read on this phone, line by line; the photo is never sent. The agent checks me in, and the cloud sees only tags. Surname search: no matches. |
| 1:20-1:32 | `voice/pipeline.m4a` | 12 | Under the hood: every word starts hidden, common words come back, then rules and a small model on the phone hide again what looks private in context. Real values wait in a vault. |
| 1:32-1:41 | `voice/results.m4a` | 9 | In 11 live runs on a simulated phone, no private value reached the cloud. On a frozen test set, 8 of 160 got through. |
| 1:41-1:51 | `voice/limit.m4a` | 10 | Limits: a test agent we built is the only one on it so far, and on the retail Mate it runs inside a test runner started from a laptop. |
| 1:51-1:55 | `voice/close.m4a` | 4 | House Rules: the protection layer under the agent. |

## How to record

- One file per line, named as in the table, into `video/voice/` (`.m4a`, `.wav` or `.mp3`). One take per file; if
  you do a line twice, keep only the better file.
- A quiet room with soft things around (a bedroom, not a kitchen). The phone's voice recorder is fine: hold it a hand
  away from your mouth, a bit to the side, the same way for every line.
- Pauses before and after the line do not matter: the build cuts the silence at both ends. Speak at a normal pace. If
  a line runs longer than its seconds, the beat grows, and the video must stay at 120 s or less
  (`./render.sh --final` checks).
- To redo one line, record that file again and overwrite it, then run `./render.sh --final`. Nothing else changes.

The `--pitch` cut (about 60 s, for the pitch) uses only these files: `intro`, `before`, `after`, `judge`, `photo`, `limit`, `close`.

## Lines for a different cut

If a feature or a take is missing at the 05:00 freeze, the render flag in [SHOTLIST.md](SHOTLIST.md) switches the
beat and its line. Record these too if the flag might be used:

- `judge` when photo=vault: "The demo: a hotel check-in from an ID card. A judge types made-up details; a specimen card with them lands on the emulator."
- `judge` when photo=plainscan: "The demo: a hotel check-in from an ID card. A judge types made-up details; a specimen card with them lands on the emulator."
- `photo` when photo=invoice: "Photos too. The phone reads an invoice itself, and the cloud gets its text as placeholders. The payment stops before I confirm."
- `photo` when photo=plainscan: "The card is read on this phone; the photo is never sent. The agent checks me in, and the cloud sees only tags. Surname search: no matches."
