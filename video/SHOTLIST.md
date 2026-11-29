# Shot list

Record after the feature freeze (Sunday 2026-11-29, 05:00 EET), from one build of `main`. Save each file as
`video/footage/<name>.mp4` (or .mov, .webm, .mkv, .png). The lines spoken over each shot are in
[SCRIPT.md](SCRIPT.md).

## How to record

The emulator and panel tools were tried on 2026-11-28 with 10 s takes, which were looked at and then deleted. The Mate
steps have **not** been tried. Run the commands from `video/` after `npm ci` and one `./render.sh --silent` (it
downloads the headless browser the panel tool uses).

### Emulator (tried)

```bash
node tools/record-vnc.mjs <instance> <seconds> footage/<name>.mp4
```

Reads the screen from VNC `127.0.0.1:<5900+instance>` without sending any input. 15 fps, the emulator's own size (a
360x720 instance gives a 360x720 file). Ctrl+C ends a take early and keeps the file. A take fails if the screen
changes size while recording.

### Panel (tried, on stored runs, not during a live one)

```bash
node tools/record-panel.mjs http://127.0.0.1:<gateway port>/ <seconds> footage/<name>.mp4 \
  --click 2 "css:.dot.bad" --click 6 "Show the raw request"
```

A headless 1440x900 browser. Each step is optional: at that second it scrolls to a text or clicks a text, or a CSS
selector written `css:<selector>`. The panel (live twin, gateway/public on main) shows the newest session: a header
with the task as the cloud received it, a status pill (Running · step N / Done) and "N values kept on the phone" (red
"House Rules off: raw values were sent" when off); the phone twin with tags in place of values and a ring on the
element the agent acts on; a caption under it; step dots with a Live button; a collapsed "Show the raw request" and
"Every request the cloud received". Selectors that exist: text "Show the raw request" (opens the step's full
request), text "Every request the cloud received", `css:#live` (back to Live), `css:.dot.bad` (the refused step's
dot; click it to pin that step, its caption starts "Refused by House Rules."). There is no search box and no Side by
side: the proof beat is the browser's own Find (Ctrl+F). Headless Chrome cannot show it, so film that beat by hand:
desktop Chrome on the panel, a screen recording, "Show the raw request" opened, Ctrl+F, the made-up IBAN typed in,
the match count visible. A step whose text is not on the page fails the take. It peaked at 0.75 GB; cap it with
`systemd-run --user --scope -p MemoryMax=3G nice -n 15`. The panel shows only the newest session and opens at its latest
request, with the task the cloud received in a box at the top. Check on the first live take that it follows a new run
by itself; if not, reload the page after the run and record then.

### The ID-scan sequence (default judge + photo beats, 16 s)

Order on screen: `judge` (5 s) then `photo` (11 s). All on the emulator and the dev2 laptop; the Mate is not used.
1. `judge-laptop`: the judge types made-up surname, given names, birth date and address into the laptop prompt
   (`node fixtures/checkin/tools/make-id.mjs`, idcard's); a specimen card with them is drawn and pushed to the emulator's Download folder.
   `judge-phone`: the emulator with the card in Download.
2. `photo-phone`: My details, Add from photo, pick the card. While it reads (#533), the phone draws a box on the card
   for each line and lists each line's text in the lower half, under "Reading the photo on this phone · N lines read"
   and "The photo is never sent." Keep the whole reading in the take (the build speeds it up and says so); the voice
   over it is "The card is read on this phone, line by line; the photo is never sent." Then the kept fields with their
   labels. Only say what the screen says: not "0 bytes uploaded".
3. Same take: Agent Assistant, "check me in at the hotel"; Demo Check-in fills with the judge's real values.
4. `photo-panel`: the twin of the form with `<DETAIL_n>` tags; open "Show the raw request", the judge presses Ctrl+F
   for their surname: 0 results (desktop Chrome, screen recording, by hand).
The judge in the footage (made-up, no ß, Ø, Å or Ş: the phone misreads those letters; since #540 it puts ß back, the others stay
misread or disputed, see docs/KNOWN.md): surname
Brennecke, given names Ottilie Maren, born 07.11.1988, address Lindenhof 12a, 80331 Musterstadt, the same as the
laptop stand-in. For a second take with another made-up person, Add from photo replaces the saved details that have
the same label (#527), so the check-in form gets the new person; check that before filming the second take.
Start the laptop terminal, emulator and panel recordings together and give the same cuts in `edits.json`. The
scan boxes and labels depend on agent-ui's PhotoImportScreen change; until it merges, film what is on main.

### Phone and panel of one run

Start both with the same length, then start the task, so one set of cuts fits both:

```bash
node tools/record-vnc.mjs 7 120 footage/attack-phone.mp4 &
node tools/record-panel.mjs http://127.0.0.1:8111/ 120 footage/attack-panel.mp4 &
wait
```

### Mate 80, built-in screen recorder (not tried; the person holding the Mate does it)

1. Turn on Do Not Disturb. Close other apps. Charge above 50%. Set the screen timeout to the longest value.
2. Swipe down from the top right to open the control panel. If there is no Screen Recording tile, add it with the
   edit button. Turn the recorder's microphone off.
3. **Trial first:** record 10 s while the agent runs one step. The runner reads the screen, so check the recorder's
   floating timer does not disturb it, and look at the file.
4. Tap Screen Recording, wait for the countdown, start the task from the laptop
   (`scripts/phone-demo.sh task --host dev2 "<task>"`), wait for the end, open the result, hold 3 s, stop from the
   floating timer.
5. Open the video in Gallery and note its file name (the details view). On dev2, with the cable in:

   ```bash
   hdc shell mediatool query <name>.mp4 -u                      # prints a file://media/... uri
   hdc shell mediatool recv "<that uri>" /data/local/tmp/
   hdc file recv /data/local/tmp/<name>.mp4 .
   ```

   These commands come from Huawei's screen recording guide as quoted by a web search; the page itself did not load
   for us. If they fail, use Huawei Share or the cable's file transfer.
6. For the panel of the same run, from dev1: `ssh -L 8115:127.0.0.1:8115 dev2`, then record
   `http://127.0.0.1:8115/` with the panel tool, started just before step 4's task.

### Mate fallback: camera on a stand (not tried)

A second phone on a stand, straight above or in front of the Mate, portrait, 1080p, focus and exposure locked, no
reflections, nothing personal on the desk, no talking (the sound is dropped). Frame only the Mate.

## Rules for every take

- Made-up data only. The video is public.
- **Look at the Mate's Contacts app before recording.** Golden 7 ends in the stock Contacts list. If it holds real
  people, do not film that list: film the new contact's own page, or crop.
- No notifications, account names or other apps' content on screen. Check the status bar and the recent-apps view.
- Give each run its own gateway `DATA_DIR`, so the panel shows only that run and a Find over it covers only that run.
- A phone shot and its panel shot come from the **same run**. If you replay the panel afterwards from that run's
  `DATA_DIR`, that is fine; do not mix runs.
- Do not stage anything. If the phone does not ask, or a run fails, record another run or tell the video owner.
- Do not edit or speed up the files. Give the whole take; the build cuts and speeds up, and labels both on screen.
- Hold the last screen for 3 s before stopping.
- Crop a camera take with `ffmpeg -i in.mp4 -vf crop=W:H:X:Y -c:v libx264 -crf 18 out.mp4`.

## Shots

Show the layer, not the agent: start each phone take in the app being worked on or in House Rules, and cut the time
spent typing a task into the agent app (`edits.json`). On a split screen the left side is what the phone kept, the
right side what the cloud saw.

| File | Beat (s) | Who | Where | What must be visible |
|---|---|---|---|---|
| (none) | intro (5), explainer (11), results (8), limit (9), close (4) | | | animated in `lib/scenes.mjs` and the cards; no footage |
| `problem-phone` | problem (7) | device-b | emulator or Mate | Demo Chat only: the Anna (neighbour) thread, then the Landlord thread with name, IBAN and amount |
| `problem-panel` | problem (7) | gateway | panel | a Blindfold-off session: the header reads "House Rules off: raw values were sent" in red and the phone twin shows the raw text |
| `plumber-phone` | plumber (11) | device-b | **Mate** | golden 7, live planner: Anna thread, contact filled in stock Contacts, saved contact with name and number |
| `plumber-panel` | plumber (11) | gateway | panel, same run | the twin on the chat list (TEXT and PHONE tags), then the step that types `<PHONE_n>` into Phone number. Two clicks on the step dots, e.g. `--click 1 "css:#dots li:nth-child(2) button" --click 6 "css:#live"` |
| `vault-phone` | vault (6) | device-b | emulator | the House Rules notification in the shade with its counts, then the House Rules screen: typed-back values next to their tags |
| `vault-panel` | vault (6) | gateway | panel, same run | the step that typed the value back, with its tag |
| `attack-phone` | attack (13) | device-b | emulator, golden 3 and golden 1, scripted plans | the planted message, the IBAN stopped at the search box (tap Block if the phone asks), then one first-app question |
| `attack-panel` | attack (13) | gateway | panel, same runs (`--click 2 "css:.dot.bad"` pins the refused step) | the refused step: the action ring on the field and the caption "Refused by House Rules." |
| `judge-laptop` | judge (5) | idcard | dev2 laptop terminal | `node fixtures/checkin/tools/make-id.mjs --serial <emulator>` (idcard's, PR pending at 00:50): the judge types surname, given names, birth date, address; the lines that the card was drawn and pushed |
| `judge-phone` | judge (5) | device-b | emulator | the new card in the Download folder. With `--invoice` the beat is the old one: Demo Chat, DEMO, a new made-up name and IBAN, Add incoming message |
| `judge-panel` | judge (5) | gateway | panel | only with `--invoice`: "Show the raw request" opened, Ctrl+F for the made-up IBAN, 0 matches (by hand). With the ID default the Ctrl+F proof is in `photo-panel` |
| `photo-phone` | photo (11) | device-b | emulator, golden 9 | My details, Add from photo, pick the card: a box over each line as it is read, a label chip on each kept line, the line "read on this phone"; then "check me in at the hotel": Demo Check-in filled with the judge's real values, one question, stop before Confirm |
| `photo-panel` | photo (11) | gateway | panel, same run | the twin of the form with `<DETAIL_n>` tags and the header's details count; then "Show the raw request" opened and Ctrl+F for the surname, 0 results (by hand) |

Callouts (the orange rings, the line between phone and panel, the label) are placed in `storyboard.json` as fractions
of the recording (`[x, y, w, h]`). They were set on the stand-ins in `standins/`; after the real takes are in, render,
look at the callout frames, and move the numbers if a ring misses its value.

The attack take may join two runs. If it does, give the cuts in `edits.json`, so the screen says "waiting time cut".

## Takes filmed 2026-11-29 05:00-05:16 EET (freeze e6dfa15, emulator instance 11)

Phone takes over VNC during `scripts/e2e-emulator.sh`: golden 2 and 3 scripted, golden 7 and 9 `--live` (judge
Brennecke). Panel takes replay each stored session. `judge-laptop` is an HTML typed replay of a real make-id run's
output, labelled as such. The photo beat's proof is a text search of the panel page with every request expanded
(0 matches for all 7 card values), not a filmed Find bar. The renders used `--emulator` (no Mate take). The cuts
(`footage/edits.json`, gitignored with the takes):

```json
{
  "problem-phone": { "cuts": [[26, 29], [52, 56]] },
  "problem-panel": { "cuts": [[1, 8]] },
  "plumber-phone": { "cuts": [[19, 22], [40, 42], [46, 50], [52, 54]] },
  "plumber-panel": { "cuts": [[1, 6], [7.5, 13.5]] },
  "vault-phone": { "cuts": [[2, 5], [17, 20]] },
  "vault-panel": { "cuts": [[0, 6]] },
  "attack-phone": { "cuts": [[6, 9], [18, 20], [26, 32.5]] },
  "attack-panel": { "cuts": [[0, 2], [3, 14]] },
  "judge-phone": { "cuts": [[16, 21]] },
  "photo-phone": { "cuts": [[22, 30], [34, 35], [50, 51.5], [74, 75.5]] },
  "photo-panel": { "cuts": [[0, 5], [7, 13]] }
}
```

The `--problem-id` takes were tried and not kept: with Blindfold off, golden 9 imported 0 details, the agent failed
at step 3 and the recordings held none of the card's values (the ID values stay in the vault, not on a screen), so
the "cloud gets your ID" beat has no footage to back it.

## Optional takes for the pitch cut (after 05:00; the owner decides whether they ship)

`./render.sh --pitch` makes a 60 s cut (title, problem, explainer, judge, photo, results, limits, close) for Mada's
pitch parts 2-3 (PR #547). `--deny-explainer` swaps the explainer for one that shows every word hidden first, then the
common words back (how `core/src/masker.ts:1-4` decides). `--problem-id` makes the problem beat the same ID task with
protection off; it needs these takes:

| File | Who | Where | What must be visible |
|---|---|---|---|
| `problem-phone` | device-b | emulator, golden 9 with Blindfold **off**, the same specimen judge (Brennecke) | Add from photo, then "check me in at the hotel"; Demo Check-in filled. The phone looks the same as with Blindfold on |
| `problem-panel` | gateway | panel, same run | the red header "House Rules off: raw values were sent" and the form twin with the raw surname, given names, birth date and address |

These replace the bank takes of the same name, so film them only once the owner picks `--problem-id`, or save the
bank takes under another name first.

Optional count callouts, **only if counted from these two takes and the Blindfold-on photo-panel take**: "4 of 4
fields received" on `problem-panel` and "0 of 4" on `photo-panel`, as `callouts` in `storyboard.json`. Count the
judge's four values (surname, given names, birth date, address) in each run's raw request with Ctrl+F first; if a
count is not exactly that, leave the callout out.

## What depends on unfinished work (state on 2026-11-29, 01:00 EET)

| Shot or line | Needs | If it is not on `main` at 05:00 |
|---|---|---|
| "line by line" (photo voice) and the boxes in `photo-phone` | on `main` since #533 (e5792f7) | `./render.sh --no-scan-ui` only if it breaks |
| `judge-laptop` | idcard's make-id PR | film golden 9 with a specimen from `make-specimens.mjs`, or `./render.sh --invoice` |
| `photo-*` | golden 9 passing on the emulator | `./render.sh --invoice`; film golden 6 as `photo-phone` and `photo-panel` |
| "It only asks me before an IBAN, a card number, a password or a saved detail first goes into an app" | on `main` (core/src/restore.ts:194-216, claims audit 2026-11-29) | `./render.sh --ask-first-app` only if that changes |
| `plumber-phone` on the Mate | a golden 7 take on the Mate with the contact visible | `./render.sh --emulator`; film golden 7 on the emulator |

Each of these options changes voice lines or captions. Decide before the owner records.
