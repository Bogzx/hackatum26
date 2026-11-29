#!/usr/bin/env bash
# Cuts the picture of the "how" scene out of paper/paper.pdf at commit 2962cd8 (600 dpi, unchanged pixels):
# Equation 18 of appendix B, "The House Rules rule" (page 38).
#   video/assets/paper-crops.sh <path to paper.pdf at 2962cd8>
set -euo pipefail
pdf="${1:?usage: paper-crops.sh <paper.pdf>}"
out="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
pdftoppm -f 38 -l 38 -r 600 -x 860 -y 540 -W 3240 -H 180 -png -singlefile "$pdf" "$out/paper-rule-equation"
