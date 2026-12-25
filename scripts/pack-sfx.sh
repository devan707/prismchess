#!/usr/bin/env bash
# Gets sound files ready for the game: cuts silence from both ends, evens out
# the loudness, fades the tail and makes a small mono mp3.
#
#   scripts/pack-sfx.sh <folder with the originals>
#
# Each original is named after its sound in src/audio/sounds.ts, such as
# launch-arrow.mp3 or explosion.wav. The loud moment should come right at the
# start, because the game starts the file when the picture lands. Needs ffmpeg.
set -euo pipefail
from="$1"
to="$(dirname "$0")/../src/assets/sfx"
mkdir -p "$to"
for f in "$from"/*.{mp3,wav,m4a,ogg,flac}; do
  [ -e "$f" ] || continue
  name="$(basename "${f%.*}")"
  if ! grep -qE "^  \"?$name\"?: \{" "$(dirname "$0")/../src/audio/sounds.ts"; then
    echo "skipped $name: not a sound the game knows" >&2
    continue
  fi
  front="silenceremove=start_periods=1:start_threshold=-45dB"
  # A softer cut at the end, so what rings on isn't chopped off.
  back="silenceremove=start_periods=1:start_threshold=-62dB"
  tmp="$(mktemp --suffix=.wav)"
  # At most two seconds, whatever was handed in.
  ffmpeg -v error -y -i "$f" -ac 1 -ar 44100 \
    -af "$front,areverse,$back,areverse,atrim=0:2" "$tmp"
  # These are too short for a loudness meter: as loud as each other on average, with room at the top.
  gain="$(ffmpeg -hide_banner -i "$tmp" -af volumedetect -f null - 2>&1 |
    awk '/mean_volume/ { m = $5 } /max_volume/ { p = $5 } END { g = -20 - m; h = -2 - p; print (g < h ? g : h) }')"
  len="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$tmp")"
  fade="$(awk -v l="$len" 'BEGIN { f = l < 0.3 ? l / 3 : 0.12; printf "%.3f:d=%.3f", l - f, f }')"
  ffmpeg -v error -y -i "$tmp" -af "volume=${gain}dB,afade=t=out:st=$fade" -c:a libmp3lame -b:a 64k "$to/$name.mp3"
  rm -f "$tmp"
  echo "$name: ${len%????}s, $(($(stat -c %s "$to/$name.mp3") / 1024)) KB"
done
