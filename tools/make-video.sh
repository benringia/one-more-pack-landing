#!/usr/bin/env bash
# Builds the page's trailer from the game's 30-second trailer (a version with no sound).
# Usage: tools/make-video.sh <trailer.mp4> [ffmpeg] [poster second]
# Writes video/trailer.webm (AV1), video/trailer.mp4 (H.264 fallback) and the poster frame, at 960 x 540 (the
# page shows it at most about 960 px wide; 720p doubled the size for detail nobody sees).
set -euo pipefail

SRC="$1"
FF="${2:-ffmpeg}"
POSTER_AT="${3:-2}"
OUT="$(cd "$(dirname "$0")/.." && pwd)/video"
mkdir -p "$OUT"

VF="scale=960:540:flags=lanczos,fps=30"

# H.264: every browser plays it; faststart puts the index first so playback starts before the download ends
"$FF" -y -loglevel error -i "$SRC" -an -vf "$VF" -c:v libx264 -preset slow -crf 29 -pix_fmt yuv420p \
  -movflags +faststart "$OUT/trailer.mp4"

# AV1: about half the size where the browser can decode it (listed first in the page)
"$FF" -y -loglevel error -i "$SRC" -an -vf "$VF" -c:v libaom-av1 -crf 42 -b:v 0 -cpu-used 6 -row-mt 1 \
  -pix_fmt yuv420p "$OUT/trailer.webm"

# The poster: one frame, as AVIF and WebP
"$FF" -y -loglevel error -ss "$POSTER_AT" -i "$SRC" -frames:v 1 -vf "scale=960:540:flags=lanczos" "$OUT/poster.png"
python - "$OUT" <<'PY'
import sys
from pathlib import Path
from PIL import Image
out = Path(sys.argv[1])
frame = Image.open(out / "poster.png").convert("RGB")
frame.save(out / "trailer-poster.avif", "AVIF", quality=55)
frame.save(out / "trailer-poster.webp", "WEBP", quality=78, method=6)
(out / "poster.png").unlink()
PY

ls -l "$OUT"
