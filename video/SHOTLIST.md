# Shot list

The film uses one example, a hotel check-in from an ID card (owner's pick, 2026-11-29), and one real run of it: golden
9 with the live model on the Oniro emulator, filmed after the feature freeze. The lines spoken over each beat are in
[SCRIPT.md](SCRIPT.md). Recordings go in `video/footage/<name>.mp4` (gitignored), the cuts in `footage/edits.json`.

## What each beat shows

| Beat | Source | What must be visible |
|---|---|---|
| `intro`, `before` | drawn (`leak`, `leakSent`), labelled Illustration | the check-in form read by an agent; the values on "someone else's server", sent as they are |
| `ourway` | drawn (`ourWay`), labelled Illustration | the same form: tags go out, the values drop into a vault on the phone, the cloud gets only tags, a value is typed back only into a field of its kind, the phone asks once |
| `competition`, `answer` | drawn (`approaches`, `answer`) | four approaches with their weak point, then House Rules' answer to each (`tiles` in the storyboard) |
| `how` | drawn (`how`), labelled Illustration | every word hidden, common words back, rules and the small model hide again; then the formula from `paper/formula.typ`, marked as the paper's rule |
| `judge` | `judge-phone`, `judge-laptop` | the specimen card arriving in Download; the make-id prompt with the judge's made-up details |
| `read` | `read-phone` | Add from photo: the lines read on the phone, "The photo is never sent.", Save 7 of 7 |
| `fill` | `fill-phone`, `fill-cloud.jsonl` | the one question, the fields typed with real values, the review screen; beside it the requests the cloud received, redrawn from the run's session file |
| `results`, `limit`, `close` | drawn | the numbers from README.md at aa9d25a; the limits from docs/KNOWN.md |

There is no real "before" footage: with House Rules off, golden 9 imported 0 details, the agent failed at step 3 and
the recordings held none of the card's values (the ID values stay in the vault, not on a screen). That is why
`before` is drawn and labelled.

## The takes (2026-11-29 05:00-05:16 EET, freeze `e6dfa15`, emulator instance 11)

Phone takes over VNC during `scripts/e2e-emulator.sh`, golden 9 `--live`, judge Brennecke (made-up: surname
Brennecke, given names Ottilie Maren, born 07.11.1988, Utopian, document CF91WRTKW, address Lindenhof 12a, 80331
Musterstadt). `judge-laptop` is an HTML typed replay of a real make-id run's output, labelled as such on screen.

The files in `footage/` are links into the freeze checkout (`../hackatum26-video-freeze`):

| File | Source | What the film keeps |
|---|---|---|
| `judge-phone` | `video/footage/raw/g9.mp4` | 14-21 s: Add from photo until my-id.png is selected |
| `judge-laptop` | `video/footage/raw/judge-laptop.mp4` | the whole take |
| `read-phone` | `video/footage/raw/g9.mp4` | 21-33 s: the lines read, Saved 7 details |
| `fill-phone` | `video/footage/raw/g9.mp4` | 44-79 s: Demo Check-in start, the one question (at 1x), typing, review |
| `fill-cloud.jsonl` | `dist/e2e/20261129T030615Z/golden9/golden9-session.jsonl` | every request; `clock` ties it to the phone take |

`footage/edits.json` is gitignored, so here it is as the 2026-11-29 renders used it (seconds of the take; a part
`[from, to, speed]` keeps its own speed; zoom modes: box (default), `device`, `loupe`):

```json
{
  "judge-phone": { "cuts": [[14, 21]] },
  "read-phone": {
    "cuts": [[21, 33]],
    "zooms": [{ "at": 24.5, "until": 31.4, "rect": [0, 0.12, 1, 0.58], "mode": "device", "scale": 1.1, "to": [330, 450], "duration": 0.8 }]
  },
  "fill-phone": {
    "cuts": [[44, 49.8], [49.8, 52.8, 1], [52.8, 79]],
    "zooms": [
      { "at": 50.0, "until": 52.2, "rect": [0.03, 0.045, 0.94, 0.218], "mode": "loupe", "box": [700, 260, 1000] },
      { "at": 74.5, "rect": [0.02, 0.17, 0.8, 0.38], "duration": 1.0 }
    ]
  },
  "fill-cloud": { "clock": ["2026-11-29T03:07:00.184Z", 44] }
}
```

The clock ties request 2's time to second 44 of the phone take (Demo Check-in's start screen), so each redrawn request
shows while the phone is on that screen. The fill callout's `search` list (storyboard.json) is counted at build time
from the session file and shown as a search of the 10 recorded requests. The session has 10 requests, each answered by a live `deepseek-flash` call
(none from the cache). None of the requests or model exchanges holds any value of the card: a grep for each of
BRENNECKE, OTTILIE, MAREN, 07.11.1988, 1988, UTOPIAN, CF91WRTKW, Lindenhof, 12a, 80331, Musterstadt, 05.04.2034 and
the machine-readable lines found 0 matches (2026-11-29).

## Recording again

Run the tools from `video/` after `npm ci` and one `./render.sh --silent` (it downloads the headless browser).

```bash
node tools/record-vnc.mjs <instance> <seconds> footage/<name>.mp4
```

Reads the emulator screen from VNC `127.0.0.1:<5900+instance>` without sending any input, at 15 fps and the emulator's
own size. Ctrl+C ends a take early and keeps the file. A take fails if the screen changes size while recording.

The cloud side needs no recording: copy the run's gateway session file to `footage/fill-cloud.jsonl` and set its
`clock` in `edits.json` to one request's time and the second of the phone take where that request was sent.

Rules for every take:

- Made-up data only. The video is public.
- No notifications, account names or other apps' content on screen. Check the status bar.
- Give each run its own gateway `DATA_DIR`, so the session file holds only that run.
- The phone take and the session file come from the **same run**. Do not mix runs.
- Do not stage anything. If the phone does not ask, or a run fails, record another run.
- Do not edit or speed up the files. Give the whole take; the build cuts and speeds up, and labels both on screen.
- Hold the last screen for 3 s before stopping.

## The pitch cut

`./render.sh --pitch` makes a 63 s cut (intro, before, ourway, fill, limit, close) for use inside the live pitch,
where the speaker says the competition and the answer.
