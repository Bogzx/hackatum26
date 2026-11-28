# Shot list

Record after the feature freeze (Sunday 2026-11-29, 05:00 EET), from one build of `main`. Save each file as
`video/footage/<name>.mp4` (or .mov, .webm, .mkv, .png). The lines spoken over each shot are in
[SCRIPT.md](SCRIPT.md).

None of the recording methods below has been tried yet. Try one 10 s take of each before doing the whole list.

## How to record

| Source | Method | Fallback | Format |
|---|---|---|---|
| Mate 80 | the phone's own screen recorder (control panel), Do Not Disturb on; copy the file over with a cable or Huawei Share | a second phone on a stand, pointed at the Mate | portrait, native size |
| Oniro emulator | a VNC viewer on `127.0.0.1:<5900+N>` at 100% zoom, captured with the desktop's screen recorder, cropped to the phone screen | still screenshots (`.png`) of the key screens | portrait, 720x1600 if the instance supports it, else its own size |
| Panel | the desktop's screen recorder on a browser window with a 1440x900 viewport, zoom 100% | still screenshots (`.png`) | 1440x900 |

Crop a window capture with `ffmpeg -i in.mp4 -vf crop=W:H:X:Y -c:v libx264 -crf 18 out.mp4`.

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
| `attack-panel` | attack (12) | gateway | panel, same run | the refused steps |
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
