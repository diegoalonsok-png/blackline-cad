#!/usr/bin/env bash
set -euo pipefail
proof="${1:?Pass proof directory}"
for lang in es en; do
  # Actual physical print rendered directly from the generated PDF.
  pdftoppm -singlefile -png -r 144 "$proof/$lang-actual.pdf" "$proof/$lang-print"
  # 31.667 s; starts retain portal chapter positions 0, 5.5, 10, 21.67, 27.67.
  # Capture has actual app states, not drawn screenshots. Hold each long enough to read.
  parts=(open dark scale measure-off measure-on rooms title-before title-after print)
  frames=(90 75 135 95 160 95 75 105 120)
  segments=()
  for i in "${!parts[@]}"; do
    p="$proof/$lang-${parts[$i]}.png"
    out="$proof/$lang-segment-$i.mp4"
    ffmpeg -y -loglevel error -loop 1 -framerate 30 -i "$p" -vf 'scale=1008:672:force_original_aspect_ratio=decrease,pad=1008:672:(ow-iw)/2:(oh-ih)/2:color=0xe6e8eb,setsar=1' -frames:v "${frames[$i]}" -r 30 -an -c:v libx264 -preset fast -crf 20 -pix_fmt yuv420p "$out"
    segments+=("$out")
  done
  printf "file '%s'\n" "${segments[@]}" > "$proof/$lang-concat.txt"
  ffmpeg -y -loglevel error -f concat -safe 0 -i "$proof/$lang-concat.txt" -c copy -movflags +faststart "portal/media/viewer-$lang.mp4"
  ffmpeg -y -loglevel error -i "$proof/$lang-measure-on.png" -vf 'scale=1008:672:force_original_aspect_ratio=decrease,pad=1008:672:(ow-iw)/2:(oh-ih)/2:color=0xe6e8eb' -frames:v 1 -c:v libwebp -quality 90 "portal/media/viewer-$lang.webp"
  ffprobe -v error -show_entries stream=codec_name,width,height -show_entries format=duration -of compact=p=0 "portal/media/viewer-$lang.mp4"
done
