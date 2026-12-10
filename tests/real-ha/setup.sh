#!/usr/bin/env bash
# A real Home Assistant with WebRTC Camera, go2rtc and three fake cameras
# (ffmpeg), to try the card as it runs for users. Linux x86-64, needs uv,
# ffmpeg and curl. Run: tests/real-ha/setup.sh  (again any time: it restarts)
# Then: node tests/real-ha/smoke.cjs   (Playwright)
# Home Assistant: http://127.0.0.1:8123  user "test", password "test1234".
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
WORK=${WORK:-$HERE/.work}
HA_VERSION=${HA_VERSION:-2025.1.4}
GO2RTC_VERSION=${GO2RTC_VERSION:-1.9.9}
B=http://127.0.0.1:8123
mkdir -p "$WORK/config/www"

if [ ! -x "$WORK/venv/bin/hass" ]; then
  echo "Installing Home Assistant $HA_VERSION…"
  uv venv -q -p 3.13 "$WORK/venv"
  uv pip install -q --prerelease=allow -p "$WORK/venv" "homeassistant==$HA_VERSION"
fi
if [ ! -x "$WORK/go2rtc" ]; then
  echo "Downloading go2rtc $GO2RTC_VERSION…"
  curl -sSfL -o "$WORK/go2rtc" "https://github.com/AlexxIT/go2rtc/releases/download/v$GO2RTC_VERSION/go2rtc_linux_amd64"
  chmod +x "$WORK/go2rtc"
fi
WRTC="$WORK/config/custom_components/webrtc"
if [ ! -f "$WRTC/manifest.json" ]; then
  echo "Downloading WebRTC Camera…"
  for f in __init__.py config_flow.py manifest.json media_player.py services.yaml translations/en.json \
    utils.py www/digital-ptz.js www/embed.html www/video-rtc.js www/webrtc-camera.js; do
    mkdir -p "$WRTC/$(dirname "$f")"
    curl -sSfL -o "$WRTC/$f" "https://cdn.jsdelivr.net/gh/AlexxIT/WebRTC@master/custom_components/webrtc/$f"
  done
fi
# The "privacy" camera: one still picture.
[ -f "$WORK/still.png" ] || ffmpeg -loglevel error -y -f lavfi -i "color=c=black:s=1280x720" \
  -vf "drawtext=text='Privacy Mode is on':fontcolor=white:fontsize=36:x=(w-tw)/2:y=(h-th)/2" -frames:v 1 "$WORK/still.png"
cp "$HERE/configuration.yaml" "$HERE/ui-lovelace.yaml" "$WORK/config/"
sed "s#STILL#$WORK/still.png#" "$HERE/go2rtc.yaml" > "$WORK/go2rtc.yaml"
cp "$HERE/../../live-camera-card.js" "$WORK/config/www/"

pkill -f "$WORK/go2rtc" 2>/dev/null || true
pkill -f "hass -c $WORK/config" 2>/dev/null || true
sleep 1
nohup "$WORK/go2rtc" -config "$WORK/go2rtc.yaml" > "$WORK/go2rtc.log" 2>&1 &
nohup "$WORK/venv/bin/hass" -c "$WORK/config" > "$WORK/hass.log" 2>&1 &
echo "Starting Home Assistant (the first start takes a minute or two)…"
for _ in $(seq 1 120); do
  curl -sf -o /dev/null "$B/api/onboarding" && break
  sleep 3
done
WORK="$WORK" B="$B" python3 -I "$HERE/onboard.py"
echo "Ready: $B/lovelace/cam"
