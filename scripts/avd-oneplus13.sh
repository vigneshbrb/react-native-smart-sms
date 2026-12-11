#!/usr/bin/env bash
# Creates and boots an emulator matching the OnePlus 13 screen (1440x3168, ~510 dpi) on Android 15 (API 35).
# OnePlus publishes no official emulator image, so this is a stock Google APIs image with the
# OnePlus 13 hardware profile. Requires ANDROID_HOME and hardware acceleration (KVM / HVF / WHPX).
#   scripts/avd-oneplus13.sh            # create (if needed) and boot
#   scripts/avd-oneplus13.sh --create   # create only
set -euo pipefail
: "${ANDROID_HOME:?set ANDROID_HOME}"
NAME=oneplus13
API=35
case "$(uname -m)" in arm64|aarch64) ABI=arm64-v8a ;; *) ABI=x86_64 ;; esac
IMAGE="system-images;android-${API};google_apis;${ABI}"
SDK="$ANDROID_HOME/cmdline-tools/latest/bin"

yes | "$SDK/sdkmanager" --licenses >/dev/null || true
"$SDK/sdkmanager" "platform-tools" "emulator" "$IMAGE"

if ! "$SDK/avdmanager" list avd -c | grep -qx "$NAME"; then
  echo no | "$SDK/avdmanager" create avd -n "$NAME" -k "$IMAGE" -d pixel_9_pro_xl --force
  CFG="$HOME/.android/avd/$NAME.avd/config.ini"
  # OnePlus 13 hardware profile overrides.
  sed -i.bak \
    -e 's/^hw.lcd.width=.*/hw.lcd.width=1440/' \
    -e 's/^hw.lcd.height=.*/hw.lcd.height=3168/' \
    -e 's/^hw.lcd.density=.*/hw.lcd.density=510/' \
    -e 's/^hw.ramSize=.*/hw.ramSize=4096/' "$CFG"
  grep -q '^hw.lcd.width' "$CFG" || printf 'hw.lcd.width=1440\nhw.lcd.height=3168\nhw.lcd.density=510\nhw.ramSize=4096\n' >> "$CFG"
  printf 'hw.device.name=oneplus13\nhw.keyboard=yes\nshowDeviceFrame=no\n' >> "$CFG"
  echo "Created AVD $NAME ($IMAGE)"
fi
[ "${1:-}" = "--create" ] && exit 0

"$ANDROID_HOME/emulator/emulator" -avd "$NAME" -no-snapshot-save -no-boot-anim &
"$ANDROID_HOME/platform-tools/adb" wait-for-device
until [ "$("$ANDROID_HOME/platform-tools/adb" shell getprop sys.boot_completed | tr -d '\r')" = "1" ]; do sleep 2; done
"$ANDROID_HOME/platform-tools/adb" shell wm size
"$ANDROID_HOME/platform-tools/adb" shell wm density
echo "Booted $NAME"
