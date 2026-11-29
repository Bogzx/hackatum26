# Demo video

The story is House Rules, the on-device layer that strips personal data from what an AI agent's model sees. The agent
is only the demo client, so the shots show what the cloud saw against what the phone kept.

A demo video of about 130 s (150 s at most), built with [HyperFrames](https://github.com/heygen-com/hyperframes)
(Apache-2.0), which renders an HTML page to MP4 with headless Chrome and ffmpeg. `build.mjs` writes that page from
`storyboard.json`, the recordings in `footage/` and the voice takes in `voice/`. A missing recording shows its stand-in
from `standins/` marked STAND-IN.

One example runs through the film: a hotel check-in from an ID card, with a made-up guest (Brennecke). In order:

1. `title`: the House Rules icon and name, one line about the layer, and where it was built (drawn).
2. `intro` and `before`: an agent reads the check-in form and the values land on someone else's server (drawn).
3. `ourway`: the same check-in with House Rules: tags go out, the values stay in a vault on the phone and are typed
   back only into fields where they belong (drawn).
4. `competition` and `answer`: what others do, and House Rules' answer to each weak point.
5. `how`: every word starts hidden, common words come back, rules and the small model on the phone hide again what
   looks private in context; then, once, the formula we derived in our paper (`paper/formula.typ`). The phone runs
   the rules and the small model, not the formula.
6. `read` and `fill`: the real run on the Oniro emulator with a live model, in the same picture as `ourway` (layout
   `checkin`). The phone box holds unedited footage at real speed (parts cut, and labelled so), the vault the 7 details read
   from the card, and the cloud box is redrawn from that run's recorded requests (`footage/fill-cloud.jsonl`).
7. `results`, `limit`, `close`.

What is drawn rather than filmed is in `lib/scenes.mjs` and carries the label "Illustration". The numbers come from
README.md at commit aa9d25a. Every spoken line is also burned in as captions. Colours are the app's own (device/entry
color.json), the icon is the launcher icon redrawn as SVG, the type is Noto Sans and JetBrains Mono (OFL).

- Voice lines: [SCRIPT.md](SCRIPT.md)
- What to record, and how: [SHOTLIST.md](SHOTLIST.md) (recorders in `tools/`)

## Render

Needs Node 22 or later, ffmpeg and ffprobe, and `unzip`. `systemd-run` is used to cap memory when it is there.

```bash
cd video
npm ci
./render.sh --silent          # draft, placeholders allowed; writes out/demo.mp4
./render.sh --final           # refuses stand-ins, missing voice takes, a first beat over 8 s, a total over
                              # maxSeconds (150 s)
npm test                      # the editing decisions (lengths, speed labels, final checks)
node build.mjs --script       # rewrite SCRIPT.md after changing storyboard.json
```

Options: `--pitch` (a 65 s cut for the pitch: intro, before, ourway, fill, limit, close; no title, since the pitch is
presented live), `--silent` (no voice takes required).

The first run downloads Chrome Headless Shell into `~/.local/share/hackatum26-video/hf`. HyperFrames refuses a cache
under a directory other accounts can write to, which is the case for a group-writable `~/.cache`; set
`HYPERFRAMES_CACHE_DIR` to use another private directory. The script turns HyperFrames telemetry off.

## What the build does to the recordings

- Keeps the parts named in `footage/edits.json`, or the whole take. A part written `[from, to, speed]` keeps its own
  speed; the other parts share the time that is left.
- Speeds a take up if it is longer than its beat, and holds its last frame if it is shorter.
- Prints "2.2x speed" (or "up to 2.5x speed" when parts differ) and "parts cut" (when kept parts have a gap)
  on screen. Do not remove those labels.
- Zooms are also in `edits.json`: a box zoom inside the recording's frame (the default) and `device` (the phone grows
  beside the notes). The footage itself is never changed.
- Draws the cloud side from the run's session file (`lib/cloudview.mjs`). A callout with a `search` list becomes a
  search of the recorded requests, counted at build time.
- Cuts the silence before and after each voice take, normalises it to -16 LUFS, and times the captions to it. A beat
  grows to fit a long take.

`node build.mjs --silent --out=<dir>` builds into another directory, so a second person can build without overwriting
the shared `.build/`. There is no music.

## Measured on dev1 (2026-11-28)

Ryzen 7 9800X3D, 30 GB, Chrome used the integrated AMD GPU, Node 24.20.0, ffmpeg n8.1.3,
Chrome Headless Shell 158.0.8127.88, HyperFrames 0.9.104, 2 workers, 1920x1080 at 30 fps.

| Render | Wall time | Peak memory |
|---|---|---|
| 10 s test clip with one video (standard quality) | 8.1 s with startup (7.2 s render) | 1.5 GB |
| 83 s draft, placeholders only | 11.3 s render | 1.2 GB |
| 86 s with dummy recordings and sound | 23.2 s render | not measured |

The test clip was a plain page outside this folder. Chrome and its cache take about 290 MB on disk.
