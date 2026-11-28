# Demo video

The story is House Rules, the on-device layer that strips personal data from what an AI agent's model sees. The agent
is only the demo client, so the shots show what the cloud saw against what the phone kept.

A demo video of under 90 s, built with [HyperFrames](https://github.com/heygen-com/hyperframes) (Apache-2.0), which renders an
HTML page to MP4 with headless Chrome and ffmpeg. `build.mjs` writes that page from `storyboard.json`, the
recordings in `footage/` and the voice takes in `voice/`. A missing recording shows as a yellow PLACEHOLDER card.

- Voice lines: [SCRIPT.md](SCRIPT.md)
- What to record, and how: [SHOTLIST.md](SHOTLIST.md) (recorders in `tools/`)

## Render

Needs Node 22 or later, ffmpeg and ffprobe, and `unzip`. `systemd-run` is used to cap memory when it is there.

```bash
cd video
npm ci
./render.sh --silent          # draft, placeholders allowed; writes out/demo.mp4
./render.sh --final           # refuses placeholders, missing voice takes, an intro over 8 s, a total over 90 s
npm test                      # the editing decisions (lengths, speed labels, final checks)
node build.mjs --script       # rewrite SCRIPT.md after changing storyboard.json
```

Options: `--emulator` (golden 7 was filmed on the emulator, not the Mate), `--invoice` (the photo beat shows the
invoice photo instead of the ID), `--no-shade` (no notification and vault screen: show My details), `--ask-first-app`
(the "asks only once" behaviour is not on `main`), `--silent` (no voice takes required).

The first run downloads Chrome Headless Shell into `~/.local/share/hackatum26-video/hf`. HyperFrames refuses a cache
under a directory other accounts can write to, which is the case for a group-writable `~/.cache`; set
`HYPERFRAMES_CACHE_DIR` to use another private directory. The script turns HyperFrames telemetry off.

## What the build does to the recordings

- Keeps the parts named in `footage/edits.json`, or the whole take.
- Speeds a take up if it is longer than its beat, and holds its last frame if it is shorter.
- Prints "2.2x speed" and "waiting time cut" on screen whenever it did either. Do not remove those labels.
- Normalises voice takes to -16 LUFS. A beat grows to fit a long take.

The phone and panel takes of a beat are fitted separately, so give them the same start and end, or set cuts for each.

## Measured on dev1 (2026-11-28)

Ryzen 7 9800X3D, 30 GB, Chrome used the integrated AMD GPU, Node 24.20.0, ffmpeg n8.1.3,
Chrome Headless Shell 158.0.8127.88, HyperFrames 0.9.104, 2 workers, 1920x1080 at 30 fps.

| Render | Wall time | Peak memory |
|---|---|---|
| 10 s test clip with one video (standard quality) | 8.1 s with startup (7.2 s render) | 1.5 GB |
| 83 s draft, placeholders only | 11.3 s render | 1.2 GB |
| 86 s with dummy recordings and sound | 23.2 s render | not measured |

The test clip was a plain page outside this folder. Chrome and its cache take about 290 MB on disk.
