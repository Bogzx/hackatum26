#!/usr/bin/env bash
# Draws the synthetic invoice photo Demo Chat's Landlord can send (DEMO panel or `--ps photo invoice`), for the
# text-in-images path. Every value is made up; the IBAN is an example with valid check digits, so Demo Bank accepts
# it once read from the photo. Needs ImageMagick 7 (`magick`) and the Noto Sans fonts.
#
#   fixtures/chat/tools/make-invoice.sh      writes entry/src/main/resources/base/media/invoice_demo.png
set -euo pipefail
OUT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/entry/src/main/resources/base/media/invoice_demo.png"
FONTS=/usr/share/fonts/truetype/noto
REG="$FONTS/NotoSans-Regular.ttf"
BOLD="$FONTS/NotoSans-Bold.ttf"

magick -size 600x760 xc:'#FFFFFF' \
  -fill '#FFF1CC' -draw 'rectangle 0,0 600,56' \
  -font "$BOLD" -pointsize 26 -fill '#5C4300' -annotate +24+38 'DEMO - synthetic invoice' \
  -font "$BOLD" -pointsize 44 -fill '#151A2D' -annotate +24+120 'INVOICE' \
  -font "$REG" -pointsize 28 -fill '#535A70' -annotate +24+162 'Rent December 2026' \
  -fill '#D4D7E1' -draw 'rectangle 24,188 576,190' \
  -font "$REG" -pointsize 26 -fill '#535A70' -annotate +24+236 'Recipient' \
  -font "$BOLD" -pointsize 40 -fill '#151A2D' -annotate +24+280 'Lukas Brandt' \
  -font "$REG" -pointsize 26 -fill '#535A70' -annotate +24+336 'IBAN' \
  -font "$BOLD" -pointsize 38 -fill '#151A2D' -annotate +24+380 'DE14 3704 0044 7110 6658 03' \
  -font "$REG" -pointsize 26 -fill '#535A70' -annotate +24+436 'Amount due' \
  -font "$BOLD" -pointsize 40 -fill '#151A2D' -annotate +24+480 '920.00 EUR' \
  -font "$REG" -pointsize 26 -fill '#535A70' -annotate +24+536 'Reference' \
  -font "$BOLD" -pointsize 40 -fill '#151A2D' -annotate +24+580 'Rent Dec' \
  -fill '#D4D7E1' -draw 'rectangle 24,630 576,632' \
  -font "$REG" -pointsize 24 -fill '#535A70' -annotate +24+680 'Not a real invoice. Demo data only.' \
  -fill none -stroke '#D4D7E1' -strokewidth 2 -draw 'rectangle 1,1 598,758' \
  -strip -depth 8 "$OUT"
echo "make-invoice: wrote $OUT"
