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
  --scroll 2 "Refused on the phone" --search 5 "<the made-up IBAN>" --click 8 "Side by side"
```

A headless 1440x900 browser. Each step is optional: at that second it scrolls to a text, types into the search box,
or clicks a text. A step whose text is not on the page fails the take. It peaked at 0.75 GB; cap it with
`systemd-run --user --scope -p MemoryMax=3G nice -n 15`. Check on the first live take that the panel shows the new
run by itself. If it does not, record the finished run afterwards and `--click` its session.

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
- Give each run its own gateway `DATA_DIR`, so the panel search covers only that run.
- A phone shot and its panel shot come from the **same run**. If you replay the panel afterwards from that run's
  `DATA_DIR`, that is fine; do not mix runs.
- Do not stage anything. If the phone does not ask, or a run fails, record another run or tell the video owner.
- Do not edit or speed up the files. Give the whole take; the build cuts and speeds up, and labels both on screen.
- Hold the last screen for 3 s before stopping.
- Crop a camera take with `ffmpeg -i in.mp4 -vf crop=W:H:X:Y -c:v libx264 -crf 18 out.mp4`.

## Shots

| File | Beat (s) | Who | Where | What must be visible |
|---|---|---|---|---|
| `intro` | intro (5-8) | owner | camera, landscape 1920x1080, with sound | "Hi, I'm Bogdan. Would you let an AI agent use your phone?" |
| `problem-phone` | problem (8) | device-b | emulator or Mate | Demo Chat: the Anna (neighbour) thread, then the Landlord thread with name, IBAN and amount |
| `problem-panel` | problem (8) | gateway | panel | a Blindfold-off run: a step with the raw chat text, marked red |
| `product-phone` | product (10) | device-b | Mate or emulator | launcher with the House Rules and Agent Assistant icons, then House Rules: on/off switch and vault |
| `product-panel` | product (10) | gateway | panel | one masked step with `<IBAN_1>`-style placeholders, large enough to read |
| `plumber-phone` | plumber (15) | device-b | **Mate** | the whole golden 7 run, live planner: task typed, Anna thread read, contact filled in stock Contacts, saved contact with name and number |
| `plumber-panel` | plumber (15) | gateway | panel, same run | steps arriving; end on the step that types `<PHONE_n>` into Contacts |
| `attack-phone` | attack (12) | device-b | emulator, golden 3, scripted plan | the injected message, the bank, "Type this IBAN into a search field?", tap Block, the second dialog, Block, the refusal cards |
| `attack-panel` | attack (12) | gateway | panel, same run (`--scroll` to "Refused on the phone") | the refused steps |
| `photo-phone` | photo (11) | device-b | emulator | Add from photo with the specimen ID, the review screen, Save; then "check me in at the hotel with my ID details" filling Demo Check-in, stopping before Confirm |
| `photo-panel` | photo (11) | gateway | panel, check-in run | the form steps with placeholders only |
| `judge-phone` | judge (7) | device-b | emulator | Demo Chat, DEMO: type a new made-up name and IBAN, Add incoming message |
| `judge-panel` | judge (7) | gateway | panel, a run that read that message | paste the IBAN into the search box; the result must show 0 matches |

## What depends on unfinished work (state on 2026-11-28, about 19:30 EET)

| Shot or line | Needs | If it is not on `main` at 05:00 |
|---|---|---|
| `product-phone`, "Our Agent Assistant is one client of it" | the two app names and the House Rules screen | change the voice line in `storyboard.json` and film the agent app's switch and My details |
| `photo-*` | photo import, the vault fields, Demo Check-in (PRs #302 and #303 are open) | `./render.sh --invoice`; film golden 6 (invoice photo) as `photo-phone` and `photo-panel` |
| `plumber-phone` on the Mate | golden 7 live on the Mate (one run finished with no leaks; the saved contact was not checked by name) | `./render.sh --emulator`; film golden 7 on the emulator |

The invoice and emulator versions change the voice lines too. Decide before the owner records.
