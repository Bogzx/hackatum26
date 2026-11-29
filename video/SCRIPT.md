# Voice script

Generated from `storyboard.json` by `node build.mjs --script`; edit the storyboard, not this file. 142 s planned,
at about 150 words a minute. The words also appear on screen as captions, so read them as written.

| Time | File | s | Line |
|---|---|---|---|
| 0:00-0:05 | `voice/title.m4a` | 5 | This is House Rules, an on-device protection layer for AI agents. |
| 0:05-0:13 | `voice/intro.m4a` | 8 | AI agents can now fill in forms. They read your screen, and send it to the cloud. |
| 0:13-0:21 | `voice/before.m4a` | 8 | For a hotel check-in, someone else's server would get your name, birth date, ID number and home address. |
| 0:21-0:36 | `voice/ourway.m4a` | 15 | Same check-in, now with House Rules. The cloud gets tags, not your details. The values stay in the phone's vault. They go back only where they belong: names only into name fields. |
| 0:36-0:53 | `voice/competition.m4a` | 17 | Others take four routes. Trust the cloud, like Apple and Google: their cloud still needs your data. Allow only some agents: those you allow see everything. Stop and ask you: then you do the work. Find and hide, like Presidio: whatever it misses, leaks. |
| 0:53-1:07 | `voice/answer.m4a` | 14 | House Rules answers all four. Hidden values stay on the phone. The agent gets tags; the phone checks every field. During a task, it decides by itself. And it starts by hiding everything. |
| 1:07-1:21 | `voice/how.m4a` | 14 | Inside, every word starts hidden. Common words come back. Then the phone hides again what looks private in context, with rules and a small model. We also found a formula for it, in our paper. |
| 1:21-1:29 | `voice/judge.m4a` | 8 | For real, on the Oniro emulator: a judge types made-up details, and a specimen ID card lands on the phone. |
| 1:29-1:39 | `voice/read.m4a` | 10 | The phone reads the card, line by line. The photo is never sent, and the seven details are saved encrypted. |
| 1:39-1:55 | `voice/fill.m4a` | 16 | I ask the agent to check me in. The model answers in tags; the phone types the real values. The form gets my real details. No request holds any card value. |
| 1:55-2:06 | `voice/results.m4a` | 11 | In 11 live runs on a simulated phone, no private value reached the cloud. On a frozen test set, about one in ten harmless words were hidden. |
| 2:06-2:17 | `voice/limit.m4a` | 11 | Only our own test agent uses House Rules so far, with no interface for others. On the retail Mate, a laptop starts it. And detection has gaps. |
| 2:17-2:22 | `voice/close.m4a` | 5 | House Rules, the protection layer between your apps and the agent. |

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
