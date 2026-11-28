#!/usr/bin/env bash
# Coverage suite: everyday tasks on stock Oniro apps (Contacts, Notepad, Messaging, Settings, Phone, Calculator,
# Gallery, Files, App Store) plus golden paths 1 and 2, run through the real agent on an emulator. The tasks are
# scripts/coverage/tasks.json; scripts/coverage/run.mjs drives them and records pass/fail and where each one failed.
#
#   scripts/coverage-emulator.sh [--serial HOST:PORT] [--port 8112] [--tasks id,id] [--dist DIR] [--skip-install]
#                                [--live --env-file FILE [--data-dir DIR] [--cap-usd 2.00]]
#
# Default planner: the scripted plans in scripts/coverage/plans (no key, no cost). --live plans with DeepSeek
# through the gateway (costs money, about 15 model calls per task); its DATA_DIR (default gateway/data/coverage)
# keeps the spend ledger and the cap between runs. Golden paths 3 and 4 need their own stage resets: run them with
# scripts/e2e-emulator.sh.
# Results: DIST/coverage/<UTC time>/<task>/result.json and summary.json.
#
# Exit codes: 0 every task passed; 1 a task failed; 2 usage or missing tool; 4 install-demo failed.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
SERIAL=${ONIRO_DEVICE_SERIAL:-}
DIST="$ROOT/dist"
PORT=8112
SKIP_INSTALL=0
EXTRA=()
LIVE=0
DATA_DIR="$ROOT/gateway/data/coverage"
while [ $# -gt 0 ]; do
  case "$1" in
    --serial) SERIAL=${2:?--serial needs HOST:PORT}; shift 2 ;;
    --port) PORT=${2:?}; shift 2 ;;
    --tasks) EXTRA+=(--tasks "${2:?--tasks needs ids}"); shift 2 ;;
    --dist) DIST=${2:?}; shift 2 ;;
    --skip-install) SKIP_INSTALL=1; shift ;;
    --live) LIVE=1; shift ;;
    --env-file) EXTRA+=(--env-file "${2:?}"); shift 2 ;;
    --data-dir) DATA_DIR=${2:?}; shift 2 ;;
    --cap-usd) EXTRA+=(--cap-usd "${2:?}"); shift 2 ;;
    -h|--help) sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "coverage: unknown argument: $1" >&2; exit 2 ;;
  esac
done
[ -n "$SERIAL" ] || { echo "coverage: no device: pass --serial HOST:PORT or set ONIRO_DEVICE_SERIAL" >&2; exit 2; }
for tool in node oniro-app; do command -v "$tool" >/dev/null || { echo "coverage: $tool is not on PATH" >&2; exit 2; }; done
[ -d "$ROOT/gateway/node_modules" ] || (cd "$ROOT/gateway" && npm ci --no-audit --no-fund >/dev/null)
[ "$LIVE" = 1 ] && EXTRA+=(--live --data-dir "$DATA_DIR")

if [ "$SKIP_INSTALL" = 0 ]; then
  "$ROOT/scripts/install-demo.sh" --serial "$SERIAL" --dist "$DIST" || { echo "coverage: install-demo failed" >&2; exit 4; }
fi
OUT="$DIST/coverage/$(date -u +%Y%m%dT%H%M%SZ)"
exec node "$ROOT/scripts/coverage/run.mjs" --serial "$SERIAL" --port "$PORT" --out "$OUT" "${EXTRA[@]}"
