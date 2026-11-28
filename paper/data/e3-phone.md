# E3: what the detector costs on the emulator

The measurement record behind the paper's "On the phone" table. Measured on 2026-11-28 by the team's device
worker and copied here from its run report so that the numbers have a source in the repository. Nothing here was
measured on a physical phone.

## Setup

Oniro emulator, one instance: x86_64 QEMU with KVM, `-cpu host`, 2 virtual CPUs, 3072 MB RAM, 360x720 screen,
MindSpore Lite from the system image. Build: main `fe494e9` (the runs inside the accessibility extension: main
`20f1464` plus pull request #251, the same device code for the detector), debug build mode, which is the default
of `oniro-app build` and `oniro-app test`. Model: a candidate of the unfactorized detector with 4 layers of width
128 (input int32 [1, 64], output float32 [1, 2]). The timings depend on the model's shape, not on its weights.

## Rows

"Extension" is the accessibility extension's process, where the product runs the model. "Runner" is the process
of the on-device test runner (`aa test`).

| # | What | Extension | Runner |
|---|---|---|---|
| 1 | Detector model file (`pii.ms`, 32-bit floats) | 7,439,536 bytes | same |
| 2 | OCR model files | detector 4,207,480 bytes, recogniser 4,442,760 bytes, dictionary 27,155 bytes | same |
| 3 | Agent HAP with both models | 17,382,465 bytes | same entry HAP plus the test HAP |
| 4 | Detector load (read, build, one warm-up run) | 16 ms | 28-35 ms |
| 5 | Detector time per candidate, 2 threads (the default) | 8.9-9.5 ms | 19-21 ms |
| 6 | Detector per screen with 14 / 26 / 48 candidates | 125 / 230-248 / 431-476 ms | 279-292 / 525-636 / 983-1014 ms |
| 7 | of that, encoding (core's encoder in ArkTS) | 2-47 ms per screen | 1-38 ms per screen |
| 8 | 20 predictions on padding with 1 / 2 / 4 threads, median | 17 / 9-10 / 9 ms | 40 / 20 / 20 ms |
| 9 | same, 2 threads, CPU affinity 0 / 1 / 2, fp16 preferred | 9 / 9 / 9 / 9 ms | 20 / 21 / 20 / 20 ms |
| 10 | An ArkTS loop of 3 million iterations (CPU control) | 47-50 ms | 47-50 ms |
| 11 | OCR of one invoice photo (crop 300x380, 9 lines): prepare / detect / post-process / recognise | 101 / 497 / 17 / 2,135 ms | 98 / 413 / 16 / 1,706 ms |
| 12 | Process memory (PSS): idle / detector loaded / detector and OCR loaded | 29.2 / 83.0 / 176.0 MB | 50.7 / 99.8 / 180.2 MB |

Notes:

- Rows 5 to 9: the runner is about 2.2 times slower, in MindSpore Lite inference only. Ruled out, each by a
  measurement: a second copy of the model or of the composition, a different library (the same
  `/system/lib64/platformsdk/libmindspore-lite.so` is mapped in both processes), CPU speed (row 10), waiting for
  the CPU, host steal time, cgroups, a tracer, the build mode, and every MindSpore Lite context setting in rows 8
  and 9. The cause is not known.
- Row 11 is one photo and one run per process. The recogniser dominates: one call per line, 9 lines.
- Row 12: the extension's numbers come from two extension processes (idle, and after a task), the runner's from
  one process across two tasks.

## Commands

`H` is the SDK's `hdc`; the instance's serial is `127.0.0.1:<port>`.

- Rows 1 to 3: `ls -l device/entry/src/main/resources/rawfile/{ml,vision}` after `scripts/fetch-model.sh`, then
  `scripts/sync-core.sh && scripts/build-haps.sh --out DIST` and `ls -l DIST/agent.hap`.
- Extension, rows 4 to 7 and 11: `$H -t <serial> shell hilog -r`, then
  `$H -t <serial> shell "hilog -T BFML,BFVISION" > log &`, then
  `scripts/e2e-emulator.sh --serial <serial> --golden 1,2,3,7 --dist DIST` (rows 4 to 7) and `--golden 6` (row
  11). The log lines are `pii model <v> loaded in N ms`, `scored X of Y candidates ... in T ms (encode E ms)`
  (per candidate = T / X) and `read node=.. lines=9 read=9 prep=.. infer=.. post=.. rec=.. ms`.
- Runner, rows 4 to 7 and 11: `cd device && oniro-app test --device <serial> --class KeyHint`, a scripted gateway
  (`cd gateway && PLANNER=script SCRIPT_FILE=$PWD/test/e2e/golden-1.jsonl PORT=<port> DATA_DIR=<dir> npx tsx
  src/main.ts`), `scripts/phone-runner.sh start --serial <serial> --source dump`, then a task started with
  `aa start -b org.blindfold.agent -a EntryAbility --ps task "..." --ps blindfold on --ps gateway
  http://10.0.2.2:<port>`. The same log lines.
- Row 12: `$H -t <serial> shell "hidumper --mem <pid>"`, the `Total` PSS column, with the pid from
  `pidof org.blindfold.agent:accessibility` (extension) or `pidof org.blindfold.agent` (runner).
- Rows 8 to 10 came from throwaway builds with timing probes that are not in the repository, so they cannot be
  repeated from a clone as they are.
