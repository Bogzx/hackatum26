# Voice script

Generated from `storyboard.json` by `node build.mjs --script`; edit the storyboard, not this file. 118 s planned,
at about 150 words a minute. The words also appear on screen as captions, so read them as written.

| Time | File | s | Line |
|---|---|---|---|
| 0:00-0:08 | `voice/intro.m4a` | 8 | AI agents can now use your phone for you. To fill in a form, the agent reads your screen, your ID card too. |
| 0:08-0:16 | `voice/before.m4a` | 8 | Without protection, a hotel check-in sends your name, birth date, ID number and home address to someone else's server. |
| 0:16-0:31 | `voice/competition.m4a` | 15 | Others take four routes. Trust the cloud, like Apple and Google: their cloud still reads it. Allow only some agents: those still see everything. Stop and ask you: then you do the work. Find and hide, like Presidio: what it misses leaks. |
| 0:31-0:49 | `voice/answer.m4a` | 18 | House Rules turns each one around. Everything starts hidden on the phone. The agent still gets the layout and safe words. The phone decides which field each real value may go into. And it asks you once, only before an IBAN, a card, a password or a saved detail first goes into an app. |
| 0:49-0:57 | `voice/judge.m4a` | 8 | Here it is for real. A judge types made-up details; a specimen card with them lands on the emulator. |
| 0:57-1:07 | `voice/read.m4a` | 10 | The card is read on this phone, line by line. The photo is never sent, and the details are saved encrypted. |
| 1:07-1:23 | `voice/fill.m4a` | 16 | Then I ask the agent to check me in. It asks me once before my saved details go into the app. The form gets my real details; the cloud gets tags. Searching every request: no matches. |
| 1:23-1:35 | `voice/pipeline.m4a` | 12 | Under the hood: every word starts hidden, common words come back, then rules and a small model on the phone hide again what looks private in context. Real values wait in a vault. |
| 1:35-1:44 | `voice/results.m4a` | 9 | In 11 live runs on a simulated phone, no private value reached the cloud. On a frozen test set, 8 of 160 got through. |
| 1:44-1:54 | `voice/limit.m4a` | 10 | Limits: a test agent we built is the only one on it so far, and on the retail Mate it runs inside a test runner started from a laptop. |
| 1:54-1:58 | `voice/close.m4a` | 4 | House Rules: the protection layer under the agent. |

## How to record

- One file per line, named as in the table, into `video/voice/` (`.m4a`, `.wav` or `.mp3`). One take per file; if
  you do a line twice, keep only the better file.
- A quiet room with soft things around (a bedroom, not a kitchen). The phone's voice recorder is fine: hold it a hand
  away from your mouth, a bit to the side, the same way for every line.
- Pauses before and after the line do not matter: the build cuts the silence at both ends. Speak at a normal pace. If
  a line runs longer than its seconds, the beat grows, and the video must stay at 120 s or less
  (`./render.sh --final` checks).
- To redo one line, record that file again and overwrite it, then run `./render.sh --final`. Nothing else changes.

The `--pitch` cut (about 60 s, for the pitch) uses only these files: `intro`, `before`, `judge`, `read`, `fill`, `limit`, `close`.

## Lines for a different cut

If a feature or a take is missing at the 05:00 freeze, the render flag in [SHOTLIST.md](SHOTLIST.md) switches the
beat and its line. Record these too if the flag might be used:


