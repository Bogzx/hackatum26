#!/usr/bin/env bash
# Builds the demo HAPs into one folder for scripts/install-demo.sh.
#
#   scripts/build-haps.sh [--out DIR] [agent] [assistant] [helper] [chat] [bank] [shop] [checkin]   (default: all into dist/)
#
# Writes DIR/agent.hap, assistant.hap, helper.hap, chat.hap, bank.hap, shop.hap, checkin.hap. A project that has its own signing config gives its signed
# HAP; otherwise its unsigned HAP is signed with `oniro-app sign --hap`, which changes no tracked file. The helper is
# always signed system_basic with the accessibility config permissions (it calls the system API that enables the
# extension).
# Builds are heavy: run one at a time, e.g. `systemd-run --user --scope -p MemoryMax=8G nice -n 15 scripts/build-haps.sh`.
#
# Exit codes: 0 built, 2 usage or missing tool, 3 a build or signing step failed.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
OUT="$ROOT/dist"
HELPER_ACLS=ohos.permission.WRITE_ACCESSIBILITY_CONFIG,ohos.permission.READ_ACCESSIBILITY_CONFIG
WANT=()
while [ $# -gt 0 ]; do
  case "$1" in
    --out) OUT=${2:?--out needs a folder}; shift 2 ;;
    agent|assistant|helper|chat|bank|shop|checkin) WANT+=("$1"); shift ;;
    -h|--help) sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "build-haps: unknown argument: $1" >&2; exit 2 ;;
  esac
done
[ ${#WANT[@]} -gt 0 ] || WANT=(agent assistant helper chat bank shop checkin)
for tool in oniro-app node java; do
  command -v "$tool" >/dev/null || { echo "build-haps: $tool is not on PATH (see docs/DEV-LOOP.md)" >&2; exit 2; }
done
mkdir -p "$OUT"

project_dir() {
  case "$1" in
    agent) echo "$ROOT/device" ;;
    assistant) echo "$ROOT/device/assistant" ;;
    helper) echo "$ROOT/device/helper" ;;
    chat) echo "$ROOT/fixtures/chat" ;;
    bank) echo "$ROOT/fixtures/bank" ;;
    shop) echo "$ROOT/fixtures/shop" ;;
    checkin) echo "$ROOT/fixtures/checkin" ;;
  esac
}

# Prints "signed <path>" or "unsigned <path>" from `oniro-app build --json`.
pick_hap() {
  node -e '
    const r = JSON.parse(require("fs").readFileSync(0, "utf8"));
    if (!r.ok) { console.error(JSON.stringify(r.diagnostics ?? r.error ?? r, null, 1)); process.exit(1); }
    const haps = (r.discoveredHaps ?? {}).entry ?? { signed: [], unsigned: [] };
    const fs = require("fs");
    const mtime = (p) => fs.statSync(p).mtimeMs;
    const signed = haps.signed[0], unsigned = haps.unsigned[0];
    if (process.argv[1] !== "force-unsigned" && signed && (!unsigned || mtime(signed) >= mtime(unsigned))) {
      console.log("signed " + signed);
    } else if (unsigned) {
      console.log("unsigned " + unsigned);
    } else { console.error("no HAP found"); process.exit(1); }
  ' "$1"
}

# Prints the compiler errors of a failed `oniro-app build --json` (fails if there is nothing to print).
build_errors() {
  node -e '
    let r; try { r = JSON.parse(require("fs").readFileSync(0, "utf8")); } catch { process.exit(1); }
    const errors = (r.diagnostics ?? []).filter((d) => d.severity === "error");
    for (const d of errors) console.log([d.file && `${d.file}:${d.line}:${d.column}`, d.code, d.message].filter(Boolean).join(" "));
    if (errors.length === 0) { if (!r.error) process.exit(1); console.log(r.error); }
  '
}

# Runs a command quietly; prints its output only when it fails.
quiet() {
  local out
  if ! out=$("$@" 2>&1); then echo "$out" >&2; return 1; fi
}

for name in "${WANT[@]}"; do
  dir=$(project_dir "$name")
  [ -d "$dir" ] || { echo "build-haps: $name: $dir does not exist yet" >&2; exit 3; }
  if [ "$name" = agent ] && [ -x "$ROOT/scripts/sync-core.sh" ]; then
    "$ROOT/scripts/sync-core.sh" || { echo "build-haps: agent: sync-core.sh failed" >&2; exit 3; }
  fi
  echo "build-haps: building $name ($dir)"
  log=$(mktemp)
  if ! (cd "$dir" && oniro-app build --json >"$log" 2>"$log.err"); then
    build_errors <"$log" >&2 || tail -20 "$log.err" >&2
    rm -f "$log" "$log.err"
    echo "build-haps: $name: build failed" >&2; exit 3
  fi
  mode=normal; [ "$name" = helper ] && mode=force-unsigned
  if ! picked=$(pick_hap "$mode" <"$log"); then rm -f "$log" "$log.err"; echo "build-haps: $name: no HAP" >&2; exit 3; fi
  rm -f "$log" "$log.err"
  kind=${picked%% *}; hap=${picked#* }
  if [ "$name" = helper ]; then
    quiet oniro-app sign --hap "$hap" --out "$OUT/helper.hap" --apl system_basic --acls "$HELPER_ACLS" ||
      { echo "build-haps: helper: signing failed" >&2; exit 3; }
  elif [ "$kind" = unsigned ]; then
    quiet oniro-app sign --hap "$hap" --out "$OUT/$name.hap" || { echo "build-haps: $name: signing failed" >&2; exit 3; }
  else
    cp "$hap" "$OUT/$name.hap"
  fi
  echo "build-haps: $OUT/$name.hap ($kind build$([ "$name" = helper ] && echo ', signed system_basic'))"
done
