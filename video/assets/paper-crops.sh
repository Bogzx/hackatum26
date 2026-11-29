#!/usr/bin/env bash
# Cuts the two pictures of the "how" scene out of paper/paper.pdf at commit 2962cd8 (600 dpi, unchanged pixels):
# the heading and claim of appendix B, "The House Rules rule" (page 37), and its Equation 18 (page 38).
#   video/assets/paper-crops.sh <path to paper.pdf at 2962cd8>
set -euo pipefail
pdf="${1:?usage: paper-crops.sh <paper.pdf>}"
out="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
pdftoppm -f 37 -l 37 -r 600 -x 540 -y 5140 -W 3880 -H 724 -png -singlefile "$pdf" "$out/paper-rule-claim"
pdftoppm -f 38 -l 38 -r 600 -x 860 -y 540 -W 3240 -H 180 -png -singlefile "$pdf" "$out/paper-rule-equation"
