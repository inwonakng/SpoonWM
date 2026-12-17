#!/bin/bash
# Requires a running SpoonWM with default shortcuts, hs.ipc.start(), and
# Accessibility and Screen Recording permissions granted to Hammerspoon 2.
set -euo pipefail
cd "$(dirname "$0")"
for tool in hs2 swiftc ffmpeg; do
    command -v "$tool" >/dev/null || { echo "Missing $tool" >&2; exit 1; }
done
hs_pid=$(echo 'hs.appinfo.pid' | hs2 --no-prompt)
[[ $hs_pid =~ ^[0-9]+$ ]] || exit 1
dir=$(mktemp -d /tmp/spoonwm.XXXXXXXX)
cleanup() {
    if [[ -n ${helper:-} ]] && kill -0 "$helper" 2>/dev/null; then kill "$helper"; fi
    rm -rf "$dir"
}
trap cleanup EXIT
trap 'exit 1' INT TERM HUP
swiftc Fieldwork.swift -o "$dir/Fieldwork"
cp record.js "$dir/record.js"
"$dir/Fieldwork" "$dir" "$hs_pid" &
helper=$!
echo 'Recording SpoonWM with your wallpaper and menu bar. Leave the mouse and keyboard idle until export.'
echo "eval(hs.fs.read('$dir/record.js'))('$dir', $helper); undefined" | hs2 --no-prompt
for ((i=0; i<900; i++)); do
    [[ -f $dir/done ]] && break
    if [[ -f $dir/error ]]; then cat "$dir/error" >&2; exit 1; fi
    kill -0 "$helper"
    sleep 0.1
done
[[ -f $dir/done ]] || { echo 'No response from Hammerspoon 2' >&2; exit 1; }
echo 'Exporting demo.mp4'
ffmpeg -hide_banner -loglevel error -nostdin -f concat -i "$dir/frames.txt" \
    -vf 'fps=30,scale=1920:1080:flags=lanczos' -c:v libx264 -pix_fmt yuv420p \
    -crf 17 -movflags +faststart "$dir/demo.mp4"
mv "$dir/demo.mp4" ../demo.mp4
