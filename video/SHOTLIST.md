# Shot list

The film uses one example, a hotel check-in from an ID card (owner's pick, 2026-11-29), and one real run of it: golden
9 with the live model on the Oniro emulator, filmed after the feature freeze. The lines spoken over each beat are in
[SCRIPT.md](SCRIPT.md). Recordings go in `video/footage/<name>.mp4` (gitignored), the cuts in `footage/edits.json`.

## What each beat shows

| Beat | Source | What must be visible |
|---|---|---|
| `title` | drawn (`title`) | the House Rules icon and name; "The layer between your apps and an AI agent, on Oniro"; built at hackaTUM 2026 for the Huawei Oniro challenge |
| `intro`, `before` | drawn (`leak`, `leakSent`), labelled Illustration | the check-in form read by an agent; the values on "someone else's server", sent as they are |
| `ourway` | drawn (`ourWay`), labelled Illustration | the same form: tags go out, the values drop into a vault on the phone, the cloud gets tags in place of the values, a value is typed back only into a field of its kind |
| `competition`, `answer` | drawn (`approaches`, `answer`) | four approaches with their weak point, then House Rules' answer to each (`tiles` in the storyboard) |
| `how` | drawn (`how`), labelled Illustration | every word hidden, common words back, rules and the small model hide again; then, once, the formula from `paper/formula.typ`, shown as the paper's |
| `read` | `read-phone`, `fill-cloud.jsonl` (layout `checkin`) | in the phone box of `ourway`: the card on the phone and "The photo is never sent."; its 7 values move from the card into the vault as tagged rows (`vault` in the storyboard, DETAIL1-7); the cloud box empty, since the first request comes after the read |
| `fill` | `fill-phone`, `fill-cloud.jsonl` (layout `checkin`) | 3-4 moments of the run, each held long enough to read, cut between ("parts cut"): in the cloud box the form's fields with the tags that request held and the model's real answer as one pill ("type DETAIL1 into ..."), with "Request N of 10"; in the gate box the step (tag to field, the kind check) and the real value landing in the phone's field; at the end the search of all 10 requests for the card's values (0 matches) |
| `results`, `limit`, `close` | drawn | the numbers from README.md at aa9d25a; the interface from docs/AGENT-INTERFACE.md at 96a74b2; the gaps from docs/KNOWN.md:199 at 96a74b2 |

There is no real "before" footage: with House Rules off, golden 9 imported 0 details, the agent failed at step 3 and
the recordings held none of the card's values (the ID values stay in the vault, not on a screen). That is why
`before` is drawn and labelled.

## The takes (2026-11-29 05:00-05:16 EET, freeze `e6dfa15`, emulator instance 11)

Phone takes over VNC during `scripts/e2e-emulator.sh`, golden 9 `--live`, guest Brennecke (made-up: surname
Brennecke, given names Ottilie Maren, born 07.11.1988, Utopian, document CF91WRTKW, expiry 05.04.2034, address
Lindenhof 12a, 80331 Musterstadt). The card image (`my-id.png`) was drawn by `fixtures/checkin/tools/make-id.mjs` and
pushed to the emulator before the take; the film does not show that step (owner, 2026-11-29: "no creation of new id
is needed"), and the read beat labels the card a specimen of a made-up person.

`read` and `fill` use the layout `checkin`: the phone box, cloud box and vault of `ourway`, filled with the real run,
so the real check-in sits in the same picture as the drawn one.

The files in `footage/` are links into the freeze checkout (`../hackatum26-video-freeze`):

| File | Source | What the film keeps |
|---|---|---|
| `read-phone` | `video/footage/raw/g9.mp4` | 24.4-29.5 s at real speed: the card read line by line, "The photo is never sent." under it; the last frame holds. The values fly from the card into the vault from 28.7 s, one row every 0.15 s. "Save 7 of 7" and "Saved 7 details" are not kept (the latter's small text says "anywhere else it asks you first") |
| `fill-phone` | `video/footage/raw/g9.mp4` | four parts at real speed, "parts cut": 46.0-49.85 s (requests 2-3: Start check-in, the empty form, `DETAIL2` into Given names), 54.3-59.85 s (requests 4-5: `DETAIL1` into Surname, BRENNECKE typed, then the form as the cloud sees it), 68.7-72.2 s (request 8: `DETAIL7` into Home address, the value lands at 70.73 s), 73.1-75.0 s (request 9: Review check-in); the review screen then holds for the search. The House Rules question (49.97-52.47 s) is in no kept part (owner, 2026-11-29: no question in our demo parts) |
| `fill-cloud.jsonl` | `dist/e2e/20261129T030615Z/golden9/golden9-session.jsonl` | every request; `clock` ties it to the phone take |

`footage/edits.json` is gitignored, so here it is as the 2026-11-29 renders used it (seconds of the take; a part
`[from, to, speed]` keeps its own speed; `vault` says when (take second) and from where (frame px) the values fly
into the vault, one row every `every` s; `gate` names the request whose step the House Rules box shows and where its
value lands on the phone (source px); no zooms in the `checkin` layout):

```json
{
  "read-phone": { "cuts": [[24.4, 29.5]], "vault": { "at": 28.7, "from": [171, 199], "every": 0.15 } },
  "fill-phone": { "cuts": [[46.0, 49.85], [54.3, 59.85], [68.7, 72.2], [73.1, 75.0]] },
  "fill-cloud": {
    "clock": [["2026-11-29T03:07:00.184Z", 46.3], ["2026-11-29T03:07:07.099Z", 54.77]],
    "gate": [{ "request": 8, "to": [150, 377] }]
  }
}
```

The clock has one anchor per stretch of the phone take: the recording loses about 1.5 s while the system banner is up,
which the cut skips. Request 2 is at second 46.3 and request 4 at second 54.77, so each redrawn request shows while
the phone is on that screen. The fill callout's `search` list (storyboard.json) is counted at build time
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
`clock` in `edits.json` to a list of [request time, second of the phone take] pairs, one for each stretch of the take.

Rules for every take:

- Made-up data only. The video is public.
- No notifications, account names or other apps' content on screen. Check the status bar.
- Give each run its own gateway `DATA_DIR`, so the session file holds only that run.
- The phone take and the session file come from the **same run**. Do not mix runs.
- Do not stage anything. If the phone does not ask, or a run fails, record another run.
- Do not edit or speed up the files. Give the whole take; the build cuts and speeds up, and labels both on screen.
- Hold the last screen for 3 s before stopping.

## The pitch cut

`./render.sh --pitch` makes a 65 s cut (intro, before, ourway, fill, limit, close; no title) for use inside the live pitch,
where the speaker says the competition and the answer.
