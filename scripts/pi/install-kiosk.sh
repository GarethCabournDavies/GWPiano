#!/bin/bash
# Set up a Raspberry Pi (Raspberry Pi OS desktop, labwc) to start the GW Piano
# kiosk at login. Run on the Pi as the desktop user, with both screens connected:
#   bash install-kiosk.sh
# Re-running it is safe. Remove everything with: bash install-kiosk.sh --uninstall
#
# Overrides: SITE (built site folder), PORT, LIVE_OUTPUT and TOUCH_OUTPUT
# (display names as listed by wlr-randr), DRM_DIR (for testing).
set -euo pipefail

SITE="${SITE:-$HOME/gw-piano-site}"
PORT="${PORT:-8000}"
DRM_DIR="${DRM_DIR:-/sys/class/drm}"
CONFIG="${XDG_CONFIG_HOME:-$HOME/.config}"
UNIT="$CONFIG/systemd/user/gw-piano-server.service"
DESKTOP="$CONFIG/autostart/gw-piano-kiosk.desktop"
LAUNCHER="$HOME/.local/bin/gw-piano-kiosk"
PROFILE="$HOME/.local/share/gw-piano-kiosk"
CACHE="$HOME/.cache/gw-piano-kiosk"
RC="$CONFIG/labwc/rc.xml"
MARK="gw-piano-kiosk"

# Remove this script's window rules from rc.xml, leaving any other settings alone.
strip_rules() {
  if [ -f "$RC" ]; then
    sed -i "/<!-- $MARK begin -->/,/<!-- $MARK end -->/d" "$RC"
  fi
}

if [ "${1:-}" = "--uninstall" ]; then
  systemctl --user disable --now gw-piano-server.service || true
  rm -f "$UNIT" "$DESKTOP" "$LAUNCHER"
  strip_rules
  systemctl --user daemon-reload
  echo "Removed. The site ($SITE) and browser profile ($PROFILE) are kept."
  exit 0
fi

fail() { echo "install-kiosk: $*" >&2; exit 1; }
[ "$(id -u)" -ne 0 ] || fail "run as the desktop user, not with sudo"
[ -f "$SITE/kiosk-live.html" ] || fail "no built site at $SITE; copy dist there first"
command -v python3 >/dev/null || fail "python3 not found"
command -v curl >/dev/null || fail "curl not found"
BROWSER="$(command -v chromium || command -v chromium-browser)" || fail "Chromium not found"

# Print the name of the first connected display of a type, e.g. HDMI-A-1 or DSI-2.
find_output() {
  local status
  for status in "$DRM_DIR"/card*-"$1"-*/status; do
    if [ -f "$status" ] && grep -qx connected "$status"; then
      basename "$(dirname "$status")" | sed 's/^card[0-9]*-//'
      return
    fi
  done
}
LIVE_OUTPUT="${LIVE_OUTPUT:-$(find_output HDMI-A)}"
TOUCH_OUTPUT="${TOUCH_OUTPUT:-$(find_output DSI)}"
[ -n "$LIVE_OUTPUT" ] || fail "no HDMI display found; connect it or set LIVE_OUTPUT"
[ -n "$TOUCH_OUTPUT" ] || fail "no DSI touch screen found; connect it or set TOUCH_OUTPUT"
echo "Live page on $LIVE_OUTPUT, controls on $TOUCH_OUTPUT"

mkdir -p "$(dirname "$UNIT")" "$(dirname "$DESKTOP")" "$(dirname "$LAUNCHER")" "$(dirname "$RC")" "$PROFILE"

# The site is served only to this Pi, not to the network.
cat > "$UNIT" <<UNIT_END
[Unit]
Description=GW Piano site server

[Service]
ExecStart=$(command -v python3) -m http.server $PORT --bind 127.0.0.1 --directory "$SITE"
Restart=always
RestartSec=2

[Install]
WantedBy=default.target
UNIT_END

cat > "$LAUNCHER" <<LAUNCHER_END
#!/bin/bash
# Open the two kiosk pages once the local server answers.
# Output goes to the journal: journalctl --user -t gw-piano-kiosk
exec > >(systemd-cat -t gw-piano-kiosk) 2>&1
URL=http://localhost:$PORT
for _ in \$(seq 60); do
  curl -fso /dev/null "\$URL/kiosk-live.html" && break
  sleep 0.5
done
# A power cut makes Chromium offer to restore pages; mark the last exit as clean.
PREFS="$PROFILE/Default/Preferences"
[ -f "\$PREFS" ] && sed -i 's/"exit_type":"Crashed"/"exit_type":"Normal"/' "\$PREFS"
# Pages come from a separate disk cache that is emptied at every start, so an
# updated site always loads without a manual refresh. The profile (with the MIDI
# permission) is kept.
rm -rf "$CACHE"
# Both pages share one profile so that they can message each other. Background
# throttling is off so the live page keeps playing while the controls have focus.
FLAGS=(--user-data-dir="$PROFILE" --disk-cache-dir="$CACHE" --ozone-platform=wayland --password-store=basic
  --autoplay-policy=no-user-gesture-required --no-first-run --noerrdialogs
  --disable-infobars --disable-session-crashed-bubble
  --disable-background-timer-throttling --disable-renderer-backgrounding
  --disable-backgrounding-occluded-windows)
"$BROWSER" "\${FLAGS[@]}" --app="\$URL/kiosk-live.html" &
sleep 5
"$BROWSER" "\${FLAGS[@]}" --app="\$URL/kiosk-controls.html" &
wait
LAUNCHER_END
chmod +x "$LAUNCHER"

cat > "$DESKTOP" <<DESKTOP_END
[Desktop Entry]
Type=Application
Name=GW Piano kiosk
Exec="$LAUNCHER"
DESKTOP_END

# Wayland apps cannot place their own windows, so labwc rules send each page to
# its screen. The identifier is the app id Chromium derives from the page URL.
RULES="$(cat <<RULES_END
<!-- $MARK begin -->
<windowRules>
  <windowRule identifier="*kiosk-live*"><action name="MoveToOutput" output="$LIVE_OUTPUT"/><action name="ToggleFullscreen"/></windowRule>
  <windowRule identifier="*kiosk-controls*"><action name="MoveToOutput" output="$TOUCH_OUTPUT"/><action name="ToggleFullscreen"/></windowRule>
</windowRules>
<!-- $MARK end -->
RULES_END
)"
if [ -s "$RC" ]; then
  [ -f "$RC.before-$MARK" ] || cp "$RC" "$RC.before-$MARK"
  strip_rules
  # The rules go just before the closing root tag.
  ROOT_TAG="$(grep -oE '</(labwc_config|openbox_config)>' "$RC" | tail -n 1)" || fail "cannot find the closing tag in $RC"
  CONTENT="$(cat "$RC")"
  printf '%s\n%s\n%s\n' "${CONTENT%"$ROOT_TAG"*}" "$RULES" "$ROOT_TAG" > "$RC"
else
  printf '<?xml version="1.0"?>\n<labwc_config>\n%s\n</labwc_config>\n' "$RULES" > "$RC"
fi

systemctl --user daemon-reload
systemctl --user enable gw-piano-server.service
systemctl --user restart gw-piano-server.service
echo "Installed. Reboot to start the kiosk: sudo reboot"
