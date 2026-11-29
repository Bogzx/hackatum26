# Voice script

Generated from `storyboard.json` by `node build.mjs --script`; edit the storyboard, not this file. 130 s planned,
at about 150 words a minute. The words also appear on screen as captions, so read them as written.

| Time | File | s | Line |
|---|---|---|---|
| 0:00-0:05 | `voice/title.m4a` | 5 | This is House Rules, an on-device protection layer for AI agents. |
| 0:05-0:13 | `voice/intro.m4a` | 8 | AI agents can now fill in forms. They read your screen, and send it to the cloud. |
| 0:13-0:21 | `voice/before.m4a` | 8 | For a hotel check-in, someone else's server would get your name, birth date, ID number and home address. |
| 0:21-0:36 | `voice/ourway.m4a` | 15 | Same check-in, now with House Rules. The cloud gets tags, not your details. The values stay in the phone's vault. They go back only where they belong: names only into name fields. |
| 0:36-0:53 | `voice/competition.m4a` | 17 | Others take four routes. Trust the cloud, like Apple and Google: their cloud still needs your data. Allow only some agents: those you allow see everything. Stop and ask you: then you do the work. Find and hide, like Presidio: whatever it misses, leaks. |
| 0:53-1:06 | `voice/answer.m4a` | 13 | House Rules answers all four. Hidden values stay on the phone. The agent gets tags; the phone checks every field. During a task, it decides by itself. And it starts by hiding everything. |
| 1:06-1:18 | `voice/how.m4a` | 12 | Every word starts hidden. Common words come back. Then the phone hides again and looks private in context, with rules and a small model. We also found a formula for it. |
| 1:18-1:25 | `voice/read.m4a` | 7 | For real, on the Oniro emulator. The phone reads the card; the values go into the vault. |
| 1:25-1:43 | `voice/fill.m4a` | 18 | Then I ask the agent to check me in, into a hotel. A live model sees the tags, not values, and answers with a tag. The phone checks the field, and then types the real value. No request holds any card value. |
| 1:43-1:54 | `voice/results.m4a` | 11 | In 11 live runs on a simulated phone, no private value reached the cloud. On a frozen test set, about one in ten harmless words were hidden. |
| 1:54-2:05 | `voice/limit.m4a` | 11 | Any agent can plug into House Rules, through one small interface. It only sees tags, never your values. Detection still has gaps. |
| 2:05-2:10 | `voice/close.m4a` | 5 | House Rules, the protection layer between your app and the agent. |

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
