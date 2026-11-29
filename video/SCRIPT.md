# Voice script

Generated from `storyboard.json` by `node build.mjs --script`; edit the storyboard, not this file. 141 s planned,
at about 150 words a minute. The words also appear on screen as captions, so read them as written.

| Time | File | s | Line |
|---|---|---|---|
| 0:00-0:08 | `voice/intro.m4a` | 8 | AI agents can now fill in forms. They read your screen, and send it to the cloud. |
| 0:08-0:16 | `voice/before.m4a` | 8 | For a hotel check-in, someone else's server now gets your name, birth date, ID number and home address. |
| 0:16-0:31 | `voice/ourway.m4a` | 15 | Same check-in, now with House Rules. The cloud gets tags, not your details. The values stay in the phone's vault. They go back only where they belong. And it asks you once, before saved details go in. |
| 0:31-0:48 | `voice/competition.m4a` | 17 | Others take four routes. Trust the cloud, like Apple and Google: their cloud still needs your data. Allow only some agents: those you allow see everything. Stop and ask you: then you do the work. Find and hide, like Presidio: whatever it misses, leaks. |
| 0:48-1:02 | `voice/answer.m4a` | 14 | House Rules answers all four. Hidden values stay on the phone. The agent gets tags; the phone checks every field. It asks once per app, not at every step. And it starts by hiding everything. |
| 1:02-1:20 | `voice/how.m4a` | 18 | Inside, every word starts hidden. Common words come back. Then the phone hides again what looks private in context, with rules and a small model. Our paper derives one rule for this: the word, weighted by where it sits, plus context, against a threshold. |
| 1:20-1:28 | `voice/judge.m4a` | 8 | For real, on the Oniro emulator: a judge types made-up details, and a specimen ID card lands on the phone. |
| 1:28-1:38 | `voice/read.m4a` | 10 | The phone reads the card, line by line. The photo is never sent, and the seven details are saved encrypted. |
| 1:38-1:54 | `voice/fill.m4a` | 16 | I ask the agent to check me in. The phone asks me once, before my saved details go in. The form gets my real details; the cloud gets tags. No request holds any card value. |
| 1:54-2:05 | `voice/results.m4a` | 11 | In 11 live runs on a simulated phone, no private value reached the cloud. On a frozen test set, 8 of 160 got through. |
| 2:05-2:16 | `voice/limit.m4a` | 11 | Only our own test agent uses House Rules so far, with no interface for others. On the retail Mate, a laptop starts it. And detection has gaps. |
| 2:16-2:21 | `voice/close.m4a` | 5 | House Rules, the protection layer between your apps and the agent. |

## How to record

- One file per line, named as in the table, into `video/voice/` (`.m4a`, `.wav` or `.mp3`). One take per file; if
  you do a line twice, keep only the better file.
- A quiet room with soft things around (a bedroom, not a kitchen). The phone's voice recorder is fine: hold it a hand
  away from your mouth, a bit to the side, the same way for every line.
- Pauses before and after the line do not matter: the build cuts the silence at both ends. Speak at a normal pace. If
  a line runs longer than its seconds, the beat grows, and the video must stay at 150 s or less
  (`./render.sh --final` checks).
- To redo one line, record that file again and overwrite it, then run `./render.sh --final`. Nothing else changes.

The `--pitch` cut (about 60 s, for the pitch) uses only these files: `intro`, `before`, `ourway`, `fill`, `limit`, `close`.

## Lines for a different cut

If a feature or a take is missing at the 05:00 freeze, the render flag in [SHOTLIST.md](SHOTLIST.md) switches the
beat and its line. Record these too if the flag might be used:


