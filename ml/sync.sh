#!/usr/bin/env bash
# Copies ml/ and the screen dumps from dev1 to the pod (/workspace is a network FS: no owner/group).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
dumps="${DUMPS:-$HOME/Repo/hackatum26/.agents/reports/dumps}"
ssh gpu 'mkdir -p /workspace/ml-base/code /workspace/ml-base/dumps'
rsync -rltz --exclude __pycache__ --exclude .pytest_cache "$here/" gpu:/workspace/ml-base/code/ml/
rsync -rltz --exclude '*.raw.json' --include '*/' --include '*.json' --exclude '*' "$dumps/" gpu:/workspace/ml-base/dumps/
